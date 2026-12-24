"""Offline parser checks. Synthetic markup contains no book text."""
import runpy
import unittest
from pathlib import Path

module = runpy.run_path(str(Path(__file__).resolve().parents[1]/"tools/rules-source.py"))


class ParserTest(unittest.TestCase):
    def test_chapters_and_children(self):
        index = ('<details><summary class="hd-1">Test &amp; more</summary>'
                 '<a href="Rules.aspx?ID=1&NoRedirect=1">Root</a><ul><li>'
                 '<a href="Rules.aspx?ID=2&NoRedirect=1">Child</a></li></ul></details>')
        headings, roots = module["contents"](index)
        self.assertEqual(roots, ["1"])
        self.assertEqual(headings["2"], ("Test & more", "Child"))

    def test_scope_links_and_provenance(self):
        html = ('<nav>fake</nav><div class="rule"><h1 class="title">'
                '<a href="/Rules.aspx?ID=1">Root</a></h1>'
                '<div class="sources">Source <a>Test pg. 1</a></div>'
                '<div>Intro<script>fake</script><br>Two</div>'
                '<div class="rule"><h2 class="title">'
                '<a href="/Rules.aspx?ID=2">Child</a></h2>'
                '<div>Table<table><tr><td>Value</td><td>17</td></tr></table></div>'
                '</div></div><aside>fake</aside>')
        sections = module["sections"](html)
        self.assertEqual(list(sections), ["1", "2"])
        self.assertEqual(sections["1"], ("Root", "Intro\nTwo"))
        self.assertIn("Value | 17", sections["2"][1])

    def test_long_text_keeps_every_word(self):
        text = "word " * 1500 + "END."
        chunks = list(module["chunks"](text))
        self.assertEqual(" ".join(chunks), text)
        self.assertTrue(all(len(x) <= 1400 for x in chunks))


if __name__ == "__main__":
    unittest.main()
