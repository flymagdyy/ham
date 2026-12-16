#!/usr/bin/env python3
"""Static server for حم — حكايات الصحابة.

Python's built-in http.server ignores the HTTP Range header, and without it
browsers cannot seek inside an MP3: dragging the bar or jumping to a station
starts the audio over from the beginning. This server answers Range requests,
so scrubbing works. Nothing else is added: no dependencies, no external calls.
"""
import http.server
import os
import re
import socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8080"))
HOST = os.environ.get("HOST", "0.0.0.0")


class _Bounded:
    """Read at most n bytes from an open file (for 206 partial responses)."""

    def __init__(self, fh, n):
        self.fh = fh
        self.left = n

    def read(self, size=-1):
        if self.left <= 0:
            return b""
        if size is None or size < 0 or size > self.left:
            size = self.left
        data = self.fh.read(size)
        self.left -= len(data)
        return data

    def close(self):
        self.fh.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        pass

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        path = self.translate_path(self.path)
        rng = self.headers.get("Range")
        if rng is None or os.path.isdir(path) or not os.path.isfile(path):
            return super().send_head()

        match = re.match(r"bytes=(\d*)-(\d*)$", rng.strip())
        if not match:
            return super().send_head()

        size = os.path.getsize(path)
        first, last = match.group(1), match.group(2)
        if first == "":
            if last == "":
                return super().send_head()
            start = max(0, size - int(last))
            end = size - 1
        else:
            start = int(first)
            end = int(last) if last else size - 1

        if start >= size:
            self.send_response(416)
            self.send_header("Content-Range", "bytes */%d" % size)
            self.end_headers()
            return None

        end = min(end, size - 1)
        length = end - start + 1
        fh = open(path, "rb")
        fh.seek(start)

        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(length))
        self.end_headers()
        return _Bounded(fh, length)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with Server((HOST, PORT), Handler) as httpd:
        print("حم — حكايات الصحابة")
        print("افتح: http://localhost:%d" % PORT)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
