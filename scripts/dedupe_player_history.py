from pathlib import Path
import runpy
import sys

# Forward repo-root invocations to server/scripts/dedupe_player_history.py
TARGET = (
    Path(__file__).resolve().parent.parent
    / "server"
    / "scripts"
    / "dedupe_player_history.py"
)
if __name__ == "__main__":
    sys.argv[0] = str(TARGET)
    runpy.run_path(str(TARGET), run_name="__main__")
