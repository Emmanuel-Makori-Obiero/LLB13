# Case-source research

- Kenya Law case database: https://kenyalaw.org/judgments/
  - Kenya Law describes itself as the official law reporter for Kenyan judicial decisions and exposes a judgment search, advanced search, court routes, and regional/international collections.
  - The page states that its database contains approximately 300,000 Kenyan cases from 1930 to present and is updated daily.
  - Kenya Law states that automated scraping, bulk extraction, commercial redistribution, and training AI models without an explicit NCLR licence are prohibited. The implementation therefore uses live search/discovery and links users to the original source; it does not bulk-copy or seed the repository with judgment text.

- BAILII Donoghue v Stevenson: https://www.bailii.org/uk/cases/UKHL/1932/100.html
  - Title: Donoghue v Stevenson [1932] UKHL 100 (26 May 1932).
  - BAILII lists the parallel citations 1932 SC (HL) 31, [1931] UKHL 3, [1932] UKHL 100, [1932] AC 562.
  - BAILII provides the public judgment text and a printable PDF link.

- UK Supreme Court anniversary lecture: https://supremecourt.uk/uploads/donoghue_v_stevenson_90th_anniversary_speech_ae8d3d0adb.pdf
  - The official UK Supreme Court source describes Donoghue as foundational to modern tort law and explains its Scottish origin and House of Lords history.

Implementation decision: add source-aware live discovery across Kenya Law, BAILII, UK judiciary/National Archives, and other public legal-information indexes. Do not manually add named cases or bulk mirror source content. Search results retain the external URL, jurisdiction, and source label; full-text feedback is requested only for the selected result and only from an allowed source URL.
