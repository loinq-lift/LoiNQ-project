"""FILE TEST RUFF: cố ý chứa lỗi, KHÔNG chạy file này và KHÔNG commit.

Mỗi lỗi có chú thích mã rule dự kiến. Chạy:
    ruff check ruff_test_sample.py
"""

from __future__ import annotations

import datetime
import hashlib
import json
import logging
import os
import pickle
import subprocess
import sys  # F401: import không dùng
import time
from collections.abc import Sequence  # TC003: chỉ dùng cho type hint


# ---------- E, W, F: nền tảng ----------
def basic_errors(value):
    unused = 1  # F841: biến gán rồi không dùng
    if value == None:  # E711: so sánh None bằng ==
        pass
    if value == True:  # E712: so sánh True bằng ==
        return undefined_name  # F821: tên chưa định nghĩa
    square = lambda x: x * x  # E731: gán lambda vào biến
    if value:
        print("one line")  # E701: nhiều câu lệnh một dòng
    return square(value)


# ---------- B: bugbear ----------
def bugbear(items=[], when=datetime.datetime.now()):  # B006, B008, DTZ005
    for i in range(3):  # B007: biến vòng lặp không dùng
        items.append(1)
    return items


# ---------- UP: pyupgrade ----------
def upgrade(names: list[str]) -> str:  # UP006
    return "hello %s" % names[0]  # UP031: dùng f-string


# ---------- SIM, RET, PIE, C4 ----------
def simplify(a, b):
    if a:  # SIM102: if lồng nhau gộp được
        if b:
            return True
    return False  # (SIM103 nếu viết return điều kiện trực tiếp)


def superfluous_else(x):
    if x:
        return 1
    # RET505: else thừa sau return
    return 2


def useless_pass():
    # PIE790: pass thừa
    return list([i for i in range(3)])  # C410: list() bọc thừa


def ternary(flag):
    if flag:  # SIM108: nên dùng toán tử 3 ngôi
        result = "yes"
    else:
        result = "no"
    return result


# ---------- N: đặt tên ----------
class badClassName:  # N801: class phải PascalCase
    items = []  # RUF012: mutable default trong class

    def BadMethod(self):  # N802: hàm phải snake_case
        Local = 1  # N806: biến trong hàm phải chữ thường
        return Local


# ---------- RUF, PERF, PTH, ARG ----------
def ruf_perf(values, unused_arg):  # ARG001: tham số không dùng
    out = []
    for v in values:  # PERF401: nên dùng list comprehension
        out.append(v * 2)
    merged = out + [1, 2]  # RUF005: nên dùng [*out, 1, 2]
    return merged


def use_pathlib(name):
    path = os.path.join("data", name)  # PTH118: dùng pathlib
    with open(path) as f:  # PTH123: dùng Path.open()
        return f.read()


def only_type_hint(seq: Sequence[int]) -> int:
    return len(seq)


# ---------- S: bảo mật ----------
PASSWORD = "123456"  # S105: mật khẩu hard-code


def security(user_input, table):
    assert user_input  # S101: assert trong code chạy thật
    eval(user_input)  # S307: eval
    exec(user_input)  # S102: exec
    pickle.loads(user_input)  # S301: pickle không an toàn
    hashlib.md5(user_input.encode())  # S324: hash yếu
    subprocess.run(user_input, shell=True)  # S602: shell=True
    return f"SELECT * FROM {table} WHERE id = {user_input}"  # S608: SQL ghép chuỗi


# ---------- T20, BLE, E722 ----------
def debug_and_except():
    print("debug")  # T201: print bị sót
    try:
        json.loads("{}")
    except Exception:  # BLE001: except quá rộng
        pass  # S110: try/except/pass nuốt lỗi
    try:
        json.loads("{}")
    except:  # E722: bare except
        return


# ---------- ASYNC ----------
async def blocking_in_async():
    time.sleep(1)  # ASYNC251: hàm chặn trong coroutine


# ---------- LOG, G ----------
logger = logging.getLogger(__file__)  # LOG002: dùng __name__


def log_badly(name):
    logger.warning("deprecated")  # LOG009 / G010: warn() cũ
    logger.info(f"hello {name}")  # G004: f-string trong log
    logging.info("root logger")  # LOG015: gọi root logger
    sys.exit(1)
