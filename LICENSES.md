# Data and tool licences

| What | Licence | Where it is used |
|---|---|---|
| ConceptNet Numberbatch 19.08 (Robyn Speer, Joshua Chin, Catherine Havasi), https://github.com/commonsense/conceptnet-numberbatch | CC BY-SA 4.0 | Closeness between words. `site/data/n-*.bin`, `rank.bin` and `days.json` are derived from it and are shared under CC BY-SA 4.0. |
| ConceptNet 5.7 assertions, https://conceptnet.io (includes Open Mind Common Sense contributions, "Verbosity" game data, WordNet 3.1 and Wiktionary) | CC BY-SA 4.0 | Direct links and their sentences: `site/data/l-*.txt`, `days.json`, shared under CC BY-SA 4.0. |
| Open English WordNet 2025, https://en-word.net | CC BY 4.0 | Links from its definitions: `tools/links_dict.txt`, `site/data/l-*.txt`. Its texts are not published. |
| Simple English Wiktionary, https://simple.wiktionary.org, as extracted by Wiktextract, https://kaikki.org | CC BY-SA 4.0 | As above, shared under CC BY-SA 4.0. Its texts are not published. |
| Turkish Wiktionary (Vikisözlük), https://tr.wiktionary.org, as extracted by Wiktextract, https://kaikki.org | CC BY-SA 4.0 | Links from its definitions: `tools/tr/links_dict.txt`, `site/tr/data/l-*.txt`, shared under CC BY-SA 4.0. Its texts are not published. |
| fastText Common Crawl vectors, Turkish `cc.tr.300` (Grave et al., 2018), https://fasttext.cc/docs/en/crawl-vectors.html | CC BY-SA 3.0 (its share-alike allows a later version, so what is derived is shared under 4.0) | Closeness between Turkish words: `site/tr/data/n-*.bin`, `rank.bin`, `days.json`. The file itself is not published. |
| Dusk Series Visual Asset (own library) | Sugarmaniac | `site/img/*.png`, pulled into `art/` with the library's `tools/sync.py` (list: its `games/duskspark.txt`) and exported by `tools/site_art.py`. |
| Figtree, Spectral | SIL OFL 1.1 | `site/fonts/`, subset; licence in `site/fonts/OFL.txt`. |
| fonttools, brotli | MIT | Build time only (font subset). |
| wordfreq 3.1.1 (Robyn Speer), https://github.com/rspeer/wordfreq | Code Apache-2.0, data CC BY-SA 4.0 | Picking and ordering the word list: `site/data/words.txt`, `aliases.txt`, shared under CC BY-SA 4.0. wordfreq includes the freely available SUBTLEX lists (Marc Brysbaert et al.), Google Books Ngrams (http://books.google.com/ngrams), OpenSubtitles, Wikipedia and others. |
| macOS `/usr/share/dict/web2` and `propernames` | Webster's Second (1934), public domain per its README | Build-time filter only; not published. |
| numpy | BSD-3-Clause | Build time only. |
