import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import not_found
from app.models import Note, User
from app.schemas.common import Page
from app.schemas.note import NoteFilters, NoteOut, NoteWrite


def get_note(db: Session, user: User, note_id: uuid.UUID) -> Note:
    note = db.scalar(select(Note).where(Note.id == note_id, Note.user_id == user.id))
    if note is None:
        raise not_found("Note")
    return note


def list_notes(db: Session, user: User, filters: NoteFilters) -> Page[NoteOut]:
    conditions = [Note.user_id == user.id]
    if filters.search and (term := filters.search.strip()):
        conditions.append(
            or_(
                Note.title.icontains(term, autoescape=True),
                Note.content.icontains(term, autoescape=True),
            )
        )
    total = db.scalar(select(func.count()).select_from(Note).where(*conditions))
    notes = db.scalars(
        select(Note)
        .where(*conditions)
        .order_by(Note.updated_at.desc(), Note.id)
        .offset((filters.page - 1) * filters.page_size)
        .limit(filters.page_size)
    )
    return Page[NoteOut](
        items=[NoteOut.model_validate(note) for note in notes],
        total=total,
        page=filters.page,
        page_size=filters.page_size,
    )


def create_note(db: Session, user: User, data: NoteWrite) -> Note:
    note = Note(user_id=user.id, **data.model_dump())
    db.add(note)
    db.commit()
    return note


def replace_note(db: Session, user: User, note_id: uuid.UUID, data: NoteWrite) -> Note:
    note = get_note(db, user, note_id)
    if (note.title, note.content) != (data.title, data.content):
        note.ai_summary = None  # it described the old text
    note.title, note.content = data.title, data.content
    db.commit()
    return note


def delete_note(db: Session, user: User, note_id: uuid.UUID) -> None:
    db.delete(get_note(db, user, note_id))
    db.commit()
