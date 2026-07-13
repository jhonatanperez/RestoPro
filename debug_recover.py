import recover_jsx as r
import os, shutil

pages = r.PAGES_DIR
path = os.path.join(pages, "Register.jsx")
bak = path + ".bak"
shutil.copy2(bak, path)

with open(path, "r", encoding="utf-8") as f:
    content = f.read()

lookup = r.build_lookup()
line = content.split(chr(10))[19]
print("Corrupted:", repr(line))

sorted_words = sorted(lookup.items(), key=lambda x: -len(x[0]))
result = list(line)
used = bytearray(len(line))

for corr, orig in sorted_words:
    clen = len(corr)
    if clen <= 1:
        continue
    pos = 0
    while True:
        pos = line.find(corr, pos)
        if pos == -1:
            break
        conflict = any(used[pos + j] for j in range(clen))
        if not conflict:
            for j in range(clen):
                result[pos + j] = orig[j]
                used[pos + j] = 1
            pos += clen
        else:
            pos += 1

print("After Phase 1:", repr("".join(result)))

i = 22
print(f"Position {i}:")
print(f"  content[i]={repr(line[i])} used={used[i]}")
print(f"  prev_c={repr(line[i-1])} next_c={repr(line[i+1])}")
print(f"  prev_alnum={line[i-1].isalnum()} next_alnum={line[i+1].isalnum()}")

left = "".join(result[max(0, i-8):i])
print(f"  left (-8): {repr(left)}")
eq_pos = left.rfind("=")
print(f"  eq_pos={eq_pos}")
if eq_pos >= 0:
    after = left[eq_pos+1:]
    print(f"  after '=': {repr(after)}")
    print(f"  after.strip(): {repr(after.strip())}")
    print(f"  not strip: {not after.strip()}")
    if not after.strip():
        pre_eq = left[eq_pos-1] if eq_pos > 0 else ""
        print(f"  pre_eq: {repr(pre_eq)} isalnum={pre_eq.isalnum()}")
        ans = '"' if (pre_eq.isalnum() or pre_eq == "_") else " "
        print(f"  Would set: {repr(ans)} (quote/space)")
