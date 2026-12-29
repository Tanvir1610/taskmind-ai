from fastapi import APIRouter, status

from app.core.security import CurrentUser, DbSession, create_access_token
from app.models import User
from app.schemas.user import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    LoginRequest,
    ProfileUpdate,
    RegisterRequest,
    TokenOut,
    UserOut,
)
from app.services import user_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _token_for(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user), user=UserOut.model_validate(user))


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: DbSession) -> TokenOut:
    return _token_for(user_service.register(db, data))


@router.post("/login")
def login(data: LoginRequest, db: DbSession) -> TokenOut:
    return _token_for(user_service.authenticate(db, data))


@router.get("/me", response_model=UserOut)
def get_profile(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_profile(data: ProfileUpdate, user: CurrentUser, db: DbSession) -> User:
    return user_service.update_profile(db, user, data)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(data: DeleteAccountRequest, user: CurrentUser, db: DbSession) -> None:
    user_service.delete_account(db, user, data.password)


@router.post("/change-password")
def change_password(data: ChangePasswordRequest, user: CurrentUser, db: DbSession) -> TokenOut:
    """Logs out every other session. Use the returned token from now on."""
    return _token_for(
        user_service.change_password(db, user, data.current_password, data.new_password)
    )
