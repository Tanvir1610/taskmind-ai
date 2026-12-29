import uuid
from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.security import CurrentUser, DbSession
from app.models import Note
from app.schemas.common import Page
from app.schemas.note import NoteFilters, NoteOut, NoteWrite
from app.services import note_service

router = APIRouter(prefix="/notes", tags=["Notes"])


@router.get("")
def list_notes(
    filters: Annotated[NoteFilters, Query()], user: CurrentUser, db: DbSession
) -> Page[NoteOut]:
    return note_service.list_notes(db, user, filters)


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(data: NoteWrite, user: CurrentUser, db: DbSession) -> Note:
    return note_service.create_note(db, user, data)


@router.get("/{note_id}", response_model=NoteOut)
def get_note(note_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Note:
    return note_service.get_note(db, user, note_id)


@router.put("/{note_id}", response_model=NoteOut)
def replace_note(note_id: uuid.UUID, data: NoteWrite, user: CurrentUser, db: DbSession) -> Note:
    return note_service.replace_note(db, user, note_id, data)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    note_service.delete_note(db, user, note_id)
