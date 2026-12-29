import json
import logging
from collections.abc import Generator
from itertools import chain

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.core.errors import AppError
from app.core.security import CurrentUser, DbSession
from app.schemas.ai import (
    AssistantOut,
    AssistantRequest,
    CategorySuggestion,
    PriorityOut,
    SummarizeRequest,
    Summary,
    TaskSource,
)
from app.services import ai_service

logger = logging.getLogger("taskmind")
router = APIRouter(prefix="/ai", tags=["AI"])


@router.post("/summarize")
def summarize(data: SummarizeRequest, user: CurrentUser, db: DbSession) -> Summary:
    """Summarize a saved task or note. The summary is stored with it."""
    return ai_service.summarize(db, user, data)


@router.post("/categorize")
def categorize(data: TaskSource, user: CurrentUser, db: DbSession) -> CategorySuggestion:
    """Suggest a category. Nothing is saved until the user accepts it."""
    return ai_service.categorize(db, user, data)


@router.post("/prioritize")
def prioritize(data: TaskSource, user: CurrentUser, db: DbSession) -> PriorityOut:
    """Suggest a priority. Nothing is saved until the user accepts it."""
    return ai_service.prioritize(db, user, data)


@router.post("/assistant")
def assistant(data: AssistantRequest, user: CurrentUser, db: DbSession) -> AssistantOut:
    """Answer a question about the user's own tasks, naming the tasks it recommends."""
    return ai_service.ask_assistant(db, user, data)


def _event(name: str, data: dict) -> str:
    # json.dumps escapes line breaks, which would otherwise end the event early.
    return f"event: {name}\ndata: {json.dumps(data)}\n\n"


@router.post("/stream")
def stream(data: AssistantRequest, user: CurrentUser, db: DbSession) -> StreamingResponse:
    """The assistant as Server-Sent Events: "delta" pieces, then "done" or "error".

    "restart" means Gemini broke off and is answering again: discard the pieces so far.
    """
    pieces = ai_service.stream_assistant(db, user, data)
    # Wait for the first piece here: until something is sent we can still answer with a
    # normal error status. After that, a failure can only be reported inside the stream.
    first = next(pieces)

    def events() -> Generator[str]:
        try:
            for text in chain([first], pieces):
                if text is None:
                    yield _event("restart", {})
                else:
                    yield _event("delta", {"text": text})
            yield _event("done", {})
        except AppError as exc:
            yield _event("error", {"code": exc.code, "message": exc.message})
        except Exception:
            logger.exception("Assistant stream failed")
            message = "The answer was interrupted. Please try again."
            yield _event("error", {"code": "internal_error", "message": message})
        finally:
            pieces.close()

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        # Ask proxies not to hold pieces back.
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
