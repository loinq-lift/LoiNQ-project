import subprocess


def run(cmd: list[str]):
    # cmd là danh sách tham số do người gọi tin cậy truyền vào, không qua shell
    subprocess.run(cmd, check=False)  # noqa: S603


def total(items: list[int]):
    return sum(items)


def bad_format(a, b):
    return a + b
