import subprocess


def run(cmd):
    subprocess.run(cmd, shell=True)


def total(items: list[int]):
    unused = 123
    return sum(items)


def bad_format(a, b):
    x = {"a": 1, "b": 2}
    return a + b
