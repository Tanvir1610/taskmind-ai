"""A local HTTP server that answers like Google's API.

The real Google SDK talks to it, so the tests cover our whole AI path except Google itself.
They show how we handle answers, NOT how good Gemini's answers are.
"""

import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from google import genai
from google.genai import types


def _message(text: str | None, reason: str = "STOP") -> dict:
    candidate: dict = {"finishReason": reason}
    if text is not None:
        candidate["content"] = {"role": "model", "parts": [{"text": text}]}
    return {"candidates": [candidate]}


class FakeGemini:
    def __init__(self) -> None:
        self.requests: list[dict] = []
        self._answers: list = []
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                size = int(self.headers["Content-Length"])
                body = json.loads(self.rfile.read(size))
                fake.requests.append({"path": self.path, "body": body})
                fake._answers.pop(0)(self)

            def log_message(self, *_):
                pass

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        self.client = self.make_client(self._server.server_port)

    @staticmethod
    def make_client(port: int) -> genai.Client:
        options = types.HttpOptions(base_url=f"http://127.0.0.1:{port}", timeout=1000)
        return genai.Client(api_key="fake", http_options=options)

    def close(self) -> None:
        self._server.shutdown()
        self._server.server_close()

    @property
    def last_prompt(self) -> str:
        return self.requests[-1]["body"]["contents"][-1]["parts"][0]["text"]

    # --- Queue up what the server should do next ---

    def _send(self, status: int, body: dict) -> None:
        def answer(handler):
            data = json.dumps(body).encode()
            handler.send_response(status)
            handler.send_header("Content-Type", "application/json")
            handler.send_header("Content-Length", str(len(data)))
            handler.end_headers()
            handler.wfile.write(data)

        self._answers.append(answer)

    def reply(self, value: dict | str | None, reason: str = "STOP") -> None:
        text = json.dumps(value) if isinstance(value, dict) else value
        self._send(200, _message(text, reason))

    def fail(self, status: int, message: str = "nope") -> None:
        self._send(status, {"error": {"code": status, "message": message, "status": "ERROR"}})

    def hang(self) -> None:
        self._answers.append(lambda handler: time.sleep(1.5))

    def stream(self, *pieces: str, then_hang: bool = False, then_fail: int = 0) -> None:
        def answer(handler):
            handler.send_response(200)
            handler.send_header("Content-Type", "text/event-stream")
            handler.end_headers()
            for piece in pieces:
                handler.wfile.write(f"data: {json.dumps(_message(piece))}\r\n\r\n".encode())
                handler.wfile.flush()
            if then_fail:
                error = {"error": {"code": then_fail, "message": "busy", "status": "UNAVAILABLE"}}
                handler.wfile.write(f"data: {json.dumps(error)}\r\n\r\n".encode())
            if then_hang:
                time.sleep(1.5)

        self._answers.append(answer)
