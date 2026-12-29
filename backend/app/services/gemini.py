"""The only file that talks to Gemini. Turns every failure into a clear AppError."""

import json
import logging
import time
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from functools import lru_cache

import httpx2
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.core.errors import AppError

logger = logging.getLogger("taskmind")

MAX_OUTPUT_TOKENS = 4096
# Seconds to wait before trying again when Google says it is overloaded (503). These moments
# usually pass quickly. Other errors are not retried: a rate limit would only get worse.
RETRY_DELAYS = (1, 3)


@lru_cache
def get_client() -> genai.Client:
    settings = get_settings()
    if settings.gemini_api_key is None:
        raise AppError(503, "ai_not_configured", "AI features are not set up on this server.")
    return genai.Client(
        api_key=settings.gemini_api_key.get_secret_value(),
        http_options=types.HttpOptions(timeout=settings.gemini_timeout_seconds * 1000),
    )


@contextmanager
def _translate_errors() -> Iterator[None]:
    """The message is for the user. The log gets the technical reason, never task text."""
    try:
        yield
    except httpx2.TimeoutException as exc:
        logger.warning("Gemini timed out")
        raise AppError(504, "ai_timeout", "The AI took too long to answer. Try again.") from exc
    except httpx2.TransportError as exc:
        logger.warning("Gemini unreachable: %s", type(exc).__name__)
        raise AppError(502, "ai_unreachable", "Could not reach the AI service. Try again.") from exc
    except errors.APIError as exc:
        logger.warning("Gemini error %s %s", exc.code, exc.status)
        if exc.code == 429:
            raise AppError(
                429, "ai_rate_limited", "The AI service is busy. Wait a minute and try again."
            ) from exc
        if exc.code == 503:
            raise AppError(
                503, "ai_overloaded", "The AI service is overloaded. Try again in a moment."
            ) from exc
        if exc.code == 504:
            raise AppError(504, "ai_timeout", "The AI took too long to answer. Try again.") from exc
        # Google answers a wrong key with 400 and "API key not valid".
        if exc.code in (401, 403, 404) or "api key" in (exc.message or "").lower():
            raise AppError(
                503, "ai_not_configured", "The AI service is not set up correctly on this server."
            ) from exc
        raise AppError(502, "ai_unavailable", "The AI service had a problem. Try again.") from exc


def _invalid_response() -> AppError:
    return AppError(502, "ai_invalid_response", "The AI gave an unusable answer. Try again.")


def _may_retry(error: AppError, delay: float | None) -> bool:
    return error.code == "ai_overloaded" and delay is not None


def _generate(
    contents: types.ContentListUnion, config: types.GenerateContentConfig
) -> types.GenerateContentResponse:
    for delay in (*RETRY_DELAYS, None):  # None marks the last attempt
        try:
            with _translate_errors():
                return get_client().models.generate_content(
                    model=get_settings().gemini_model, contents=contents, config=config
                )
        except AppError as error:
            if not _may_retry(error, delay):
                raise
            time.sleep(delay)
    raise AssertionError("unreachable: the last attempt returns or raises")


def generate_json[Output: BaseModel](
    system: str, contents: types.ContentListUnion, output: type[Output]
) -> Output:
    """Ask for JSON in the shape of `output`, and check it. One retry if it is wrong."""
    config = types.GenerateContentConfig(
        system_instruction=system,
        max_output_tokens=MAX_OUTPUT_TOKENS,
        response_mime_type="application/json",
        response_json_schema=output.model_json_schema(),
    )
    for attempt in (1, 2):
        response = _generate(contents, config)
        try:
            # .text is None when Gemini blocked the request or ran out of tokens.
            return output.model_validate_json(response.text or "")
        except ValidationError as exc:
            problems = [(e["loc"], e["type"]) for e in exc.errors()]
            logger.warning("Gemini answer rejected (attempt %d): %s", attempt, problems)
    raise _invalid_response()


def stream_text(system: str, contents: types.ContentListUnion) -> Generator[str | None]:
    """Yield the answer piece by piece as Gemini writes it.

    None means Gemini broke off partway: discard the text so far, a new answer follows.
    """
    config = types.GenerateContentConfig(
        system_instruction=system, max_output_tokens=MAX_OUTPUT_TOKENS
    )
    for delay in (*RETRY_DELAYS, None):
        received = False
        try:
            with _translate_errors():
                for chunk in get_client().models.generate_content_stream(
                    model=get_settings().gemini_model, contents=contents, config=config
                ):
                    if chunk.text:
                        received = True
                        yield chunk.text
            if not received:
                raise _invalid_response()
            return
        except AppError as error:
            if not _may_retry(error, delay):
                raise
            if received:
                yield None
            time.sleep(delay)


def as_data(tag: str, value: object) -> str:
    """Wrap user content as JSON inside a tag. Escaping "<" stops it closing the tag early."""
    text = json.dumps(value, ensure_ascii=False, default=str).replace("<", "\\u003c")
    return f"<{tag}>{text}</{tag}>"
