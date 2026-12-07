"""Mẫu code sạch theo bộ rule trong ruff.toml.

Kiểm tra:
    ruff check ruff_test_sample.py
"""

from __future__ import annotations

import ast
import asyncio
import hashlib
import json
import logging
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import TYPE_CHECKING, ClassVar

if TYPE_CHECKING:
    from collections.abc import Sequence

logger = logging.getLogger(__name__)


def basic_errors(value):
    if value:
        return value * value
    return None


def bugbear(items=None, when=None):
    items = [] if items is None else items
    when = datetime.now(tz=UTC) if when is None else when
    items.extend([1, 1, 1])
    return items, when


def upgrade(names: list[str]) -> str:
    return f"hello {names[0]}"


def simplify(a, b):
    return bool(a and b)


def superfluous_else(x):
    if x:
        return 1
    return 2


def useless_pass():
    return list(range(3))


def ternary(flag):
    return "yes" if flag else "no"


class BadClassName:
    items: ClassVar[list[int]] = []

    def bad_method(self):
        return 1


def ruf_perf(values):
    return [*(v * 2 for v in values), 1, 2]


def use_pathlib(name):
    with (Path("data") / name).open() as f:
        return f.read()


def only_type_hint(seq: Sequence[int]) -> int:
    return len(seq)


PASSWORD = os.environ.get("APP_PASSWORD", "")


def security(user_input):
    if not user_input:
        msg = "user_input is required"
        raise ValueError(msg)
    ast.literal_eval(user_input)
    hashlib.sha256(user_input.encode())
    return "SELECT id, email FROM users WHERE id = ?", (user_input,)


def debug_and_except():
    try:
        json.loads("{}")
    except json.JSONDecodeError:
        logger.exception("invalid json")
        return


async def blocking_in_async():
    await asyncio.sleep(1)


def log_badly(name):
    logger.warning("deprecated")
    logger.info("hello %s", name)
    sys.exit(1)
