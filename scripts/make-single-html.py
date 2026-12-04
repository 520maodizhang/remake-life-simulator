"""把 dist-single 的内联资源合成一个可直接双击打开的 HTML。

为什么需要它：file:// 下浏览器不会加载 type="module" 的脚本（origin null
被 CORS 拦掉），所以必须先由 vite.config.single.ts 打成 iife 单包，再由本
脚本把 JS/CSS 塞进 HTML。两件事不能合并：打包器没法内联自己的产物。

用法：
    python scripts/make-single-html.py [输出路径]
"""

import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'apps', 'web', 'dist-single')
DEFAULT_OUT = os.path.join(HERE, '..', '..', '人生重开模拟器.html')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def main():
    out_path = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT)
    html = read(os.path.join(SRC, 'index.html'))

    css_tags = re.findall(r'<link[^>]+rel="stylesheet"[^>]*>', html)
    js_tags = re.findall(r'<script[^>]+src="([^"]+)"[^>]*></script>', html)
    if len(css_tags) != 1 or len(js_tags) != 1:
        raise SystemExit('期望 1 个样式表、1 个脚本，实际 %d / %d' % (len(css_tags), len(js_tags)))

    css_href = re.search(r'href="([^"]+)"', css_tags[0]).group(1)
    css = read(os.path.join(SRC, css_href.lstrip('./')))
    js = read(os.path.join(SRC, js_tags[0].lstrip('./')))

    # </script> 出现在字符串里会提前闭合标签，必须转义。
    js = js.replace('</script', '<\\/script')
    css = css.replace('</style', '<\\/style')

    html = html.replace(css_tags[0], '<style>\n%s\n</style>' % css)
    for tag in re.findall(r'<link[^>]+rel="modulepreload"[^>]*>', html):
        html = html.replace(tag, '')
    js_tag_line = re.search(r'<script[^>]+src="[^"]+"[^>]*></script>', html).group(0)
    html = html.replace(js_tag_line, '')

    # 内联脚本没有 defer，必须放到 body 末尾，否则 #remake 还不存在。
    inline = '<script>\n%s\n</script>\n' % js
    html = html.replace('</body>', inline + '</body>')

    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)
    print('written: %s (%.2f MB)' % (out_path, os.path.getsize(out_path) / 1024 / 1024))


if __name__ == '__main__':
    main()
