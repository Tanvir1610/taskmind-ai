"""Creates the FastAPI application. Run with: uvicorn app.main:app --reload"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.routers import ai, analytics, auth, health, notes, tasks


def create_app() -> FastAPI:
    app = FastAPI(title="TaskMind AI API", version="0.3.0")

    register_error_handlers(app)

    # Added last so it is the outermost layer and error responses get CORS headers too.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origin_list,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    for module in (health, auth, tasks, notes, ai, analytics):
        app.include_router(module.router, prefix="/api")

    @app.get("/", include_in_schema=False)
    def home() -> RedirectResponse:
        """People who open the API's address see its documentation, not an error."""
        return RedirectResponse("/docs")

    return app


app = create_app()
