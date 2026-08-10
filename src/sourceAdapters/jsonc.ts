// Strips // and /* */ comments from JSONC, preserving strings.
// Ported from cc-connect's stripJSONC (MIT).
export function stripJSONC(data: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  let i = 0;

  while (i < data.length) {
    const ch = data[i];

    if (escaped) {
      out += ch;
      escaped = false;
      i++;
      continue;
    }

    if (inString) {
      out += ch;
      switch (ch) {
        case '\\':
          escaped = true;
          break;
        case '"':
          inString = false;
          break;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && i + 1 < data.length) {
      const next = data[i + 1];
      if (next === '/') {
        i += 2;
        while (i < data.length && data[i] !== '\n') {
          i++;
        }
        continue;
      }
      if (next === '*') {
        i += 2;
        let closed = false;
        while (i + 1 < data.length) {
          if (data[i] === '*' && data[i + 1] === '/') {
            i += 2;
            closed = true;
            break;
          }
          i++;
        }
        if (!closed) {
          return data; // return original; JSON.parse will give a clear error
        }
        continue;
      }
    }

    out += ch;
    i++;
  }
  return out;
}

export function parseJSONC<T>(data: string): T {
  return JSON.parse(stripJSONC(data)) as T;
}
