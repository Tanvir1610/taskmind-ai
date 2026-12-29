"""AI schemas. The first group is also sent to Gemini as the JSON shape to return."""

import uuid
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator

from app.schemas.common import Deadline, RequestModel, Text, Title, no_null_characters

AIText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=4000),
    AfterValidator(no_null_characters),
]


# --- What Gemini must return -------------------------------------------------------


class Summary(BaseModel):
    summary: AIText = Field(description="One or two sentences.")
    objective: AIText | None = Field(description="The main goal, or null if none is stated.")
    action_items: list[AIText] = Field(
        max_length=8, description="Concrete steps found in the text. Empty if there are none."
    )


class CategorySuggestion(BaseModel):
    # Literal rather than our Category enum: it keeps the JSON schema flat for Gemini.
    category: Literal["work", "personal", "education", "development", "health", "finance", "other"]
    reason: AIText = Field(description="One short sentence.")


class PriorityAdvice(BaseModel):
    priority: Literal["high", "medium", "low"]
    explanation: AIText = Field(description="Two or three sentences using only the given facts.")
    next_action: AIText = Field(description="One specific thing to do next.")


class AssistantReply(BaseModel):
    answer: AIText
    task_refs: list[str] = Field(
        max_length=20, description="Refs of the tasks the answer recommends, such as T1."
    )


# --- What our API accepts and returns ----------------------------------------------


class TaskDraft(RequestModel):
    """A task still being typed, so AI can help before it is saved."""

    title: Title
    description: Text = Field(default="", max_length=5000)
    deadline: Deadline | None = None
    estimated_minutes: int | None = Field(default=None, gt=0, le=100_000)
    importance: int | None = Field(default=None, ge=1, le=5)


class TaskSource(RequestModel):
    """Exactly one of: a saved task, or a draft."""

    task_id: uuid.UUID | None = None
    draft: TaskDraft | None = None

    @model_validator(mode="after")
    def _exactly_one(self) -> Self:
        if (self.task_id is None) == (self.draft is None):
            raise ValueError("Send either task_id or draft")
        return self


class SummarizeRequest(RequestModel):
    task_id: uuid.UUID | None = None
    note_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def _exactly_one(self) -> Self:
        if (self.task_id is None) == (self.note_id is None):
            raise ValueError("Send either task_id or note_id")
        return self


class PriorityOut(PriorityAdvice):
    missing_information: list[str] = Field(
        description="Facts the user has not provided. Worked out by our code, not by the AI."
    )


class ChatMessage(RequestModel):
    role: Literal["user", "assistant"]
    content: Text = Field(min_length=1, max_length=20_000)


class AssistantRequest(RequestModel):
    message: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=1000),
        AfterValidator(no_null_characters),
    ]
    history: list[ChatMessage] = Field(default=[], max_length=10)


class ReferencedTask(BaseModel):
    id: uuid.UUID
    title: str


class AssistantOut(BaseModel):
    answer: str
    tasks: list[ReferencedTask]
