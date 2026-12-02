"""Create a small EPUB 3 book for the disposable learning acceptance run."""

import sys
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile


with ZipFile(sys.argv[1], "w", compression=ZIP_DEFLATED) as book:
    book.writestr("mimetype", "application/epub+zip", compress_type=ZIP_STORED)
    book.writestr("META-INF/container.xml", """<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>""")
    book.writestr("EPUB/package.opf", """<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="id">urn:heba:acceptance:book</dc:identifier>
    <dc:title>Acceptance book</dc:title><dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-12-02T00:00:00Z</meta>
  </metadata>
  <manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>
  <spine><itemref idref="chapter"/></spine>
</package>""")
    book.writestr("EPUB/chapter.xhtml", """<?xml version="1.0"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
  <head><title>Acceptance book</title></head>
  <body><nav epub:type="toc"><h1>Contents</h1><ol><li><a href="chapter.xhtml#fixture">Test chapter</a></li></ol></nav>
  <section id="fixture"><h2>Test chapter</h2><p>This book contains synthetic acceptance content.</p></section></body>
</html>""")
