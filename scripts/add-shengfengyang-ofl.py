"""Add the verified Noto Serif TC license to the pinned showcase snapshot."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ORIGINAL = "985e9b84c9bb6ba53c20830108cc4d317a868ddeff4368c3893361d84c7931dd"
OFL = "5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6"
LICENSE = Path(__file__).resolve().parents[1] / "licenses/shengfengyang/noto-serif-tc-OFL.txt"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if sha256(args.original.read_bytes()).hexdigest() != ORIGINAL:
        parser.error("original ZIP SHA-256 mismatch")
    license_bytes = LICENSE.read_bytes()
    if sha256(license_bytes).hexdigest() != OFL:
        parser.error("OFL SHA-256 mismatch")
    # ZipInfo defaults to 1980-01-01. Store bytes verbatim across zlib versions.
    with ZipFile(args.original) as source, ZipFile(args.output, "x") as target:
        for entry in source.infolist():
            info = ZipInfo(entry.filename)
            info.external_attr = entry.external_attr
            target.writestr(info, source.read(entry))
        target.writestr(ZipInfo("_next/static/media/" + LICENSE.name), license_bytes)


if __name__ == "__main__":
    main()
