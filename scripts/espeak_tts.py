#!/usr/bin/env python3
"""
Offline text-to-speech via eSpeak NG, loaded from the `espeakng-loader`
wheel (pip install espeakng-loader) or any system libespeak-ng.

Reads UTF-8 text from stdin, synthesizes to the WAV path given by --out.
If eSpeak NG is not available, exits with code 42 and a clear message.
"""
import argparse
import ctypes
import os
import struct
import sys

SAMPLE_RATE = 22050  # eSpeak NG fixed output rate


def find_espeak():
    try:
        import espeakng_loader  # pip wheel bundled with data files
        return espeakng_loader.get_library_path(), espeakng_loader.get_data_path()
    except Exception:
        pass
    candidates = [
        "/usr/lib/x86_64-linux-gnu/libespeak-ng.so.1",
        "/usr/lib/x86_64-linux-gnu/libespeak-ng.so",
        "/usr/local/lib/libespeak-ng.so.1",
        "/usr/local/lib/libespeak-ng.so",
        "/usr/lib/libespeak-ng.so.1",
    ]
    data_candidates = [
        "/usr/lib/x86_64-linux-gnu/espeak-ng-data",
        "/usr/local/share/espeak-ng-data",
        "/usr/share/espeak-ng-data",
    ]
    for lib in candidates:
        if os.path.exists(lib):
            data = next((d for d in data_candidates if os.path.isdir(d)), None)
            return lib, data
    return None, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="en-us")
    ap.add_argument("--wpm", type=int, default=175)
    ap.add_argument("--pitch", type=int, default=52)
    args = ap.parse_args()

    text = sys.stdin.read().strip()
    if not text:
        print("empty text", file=sys.stderr)
        return 2

    lib_path, data_path = find_espeak()
    if not lib_path:
        print(
            "eSpeak NG library not found. Install it with one of:\n"
            "  pip install espeakng-loader\n"
            "  apt-get install libespeak-ng-dev espeak-ng-data",
            file=sys.stderr,
        )
        return 42

    AUDIO_OUTPUT_RETRIEVAL = 1
    CALLBACK = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)

    chunks = []

    @CALLBACK
    def synth_callback(wav, numsamples, events):
        if wav and numsamples > 0:
            chunks.append(ctypes.string_at(wav, numsamples * 2))
        return 0

    lib = ctypes.CDLL(lib_path)
    lib.espeak_Initialize.restype = ctypes.c_int
    lib.espeak_Initialize.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_char_p, ctypes.c_int]
    lib.espeak_SetSynthCallback.argtypes = [CALLBACK]
    lib.espeak_SetVoiceByName.argtypes = [ctypes.c_char_p]
    lib.espeak_SetParameter.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int]
    lib.espeak_Synth.argtypes = [
        ctypes.c_char_p, ctypes.c_size_t, ctypes.c_uint, ctypes.c_int,
        ctypes.c_uint, ctypes.c_uint, ctypes.POINTER(ctypes.c_uint), ctypes.c_void_p,
    ]
    lib.espeak_Synchronize.restype = ctypes.c_int

    # The data path argument accepts either the espeak-ng-data directory itself
    # or the directory containing it. Try both.
    initialized = False
    for candidate in filter(None, [data_path, os.path.dirname(data_path or "") or None, None]):
        ret = lib.espeak_Initialize(AUDIO_OUTPUT_RETRIEVAL, 0, (candidate or "").encode(), 0)
        if ret >= 0:
            initialized = True
            break
    if not initialized:
        print("espeak_Initialize failed for all data path candidates", file=sys.stderr)
        return 43

    lib.espeak_SetSynthCallback(synth_callback)
    lib.espeak_SetVoiceByName(args.voice.encode())
    lib.espeak_SetParameter(1, int(args.wpm), 0)     # espeakRATE
    lib.espeak_SetParameter(3, int(args.pitch), 0)   # espeakPITCH

    payload = text.encode("utf-8")
    uid = ctypes.c_uint(0)
    ret = lib.espeak_Synth(payload, len(payload) + 1, 0, 0, 0, 0, ctypes.byref(uid), None)
    if ret != 0:
        print(f"espeak_Synth returned {ret}", file=sys.stderr)
        return 44
    lib.espeak_Synchronize()

    pcm = b"".join(chunks)
    if len(pcm) < 64:
        print("eSpeak produced no audio", file=sys.stderr)
        return 45

    with open(args.out, "wb") as f:
        f.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE")
        f.write(b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, SAMPLE_RATE, SAMPLE_RATE * 2, 2, 16))
        f.write(b"data" + struct.pack("<I", len(pcm)) + pcm)
    return 0


if __name__ == "__main__":
    sys.exit(main())
