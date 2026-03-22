# JORADP Scraper Documentation

### 1. Overview

*This scraper is part of REGLO. Its job is to collect JORADP issues, download the PDF, extract text, and save the result in a clear folder structure.*

#### At the moment, the scraper supports:

* generating JORADP issue URLs

* checking if an issue exists

* finding the latest issue for a year

* downloading one issue or a range of issues

* extracting text directly from PDFs with a text layer

* running OCR when needed

* saving raw PDFs and extracted text

* showing clear CLI output for debugging


#### Current status:

- JORADP downloader: `Completed`

- Latest issue search: `Completed`

- Direct text extraction: `Completed`

- OCR fallback: `Completed (basic)`

- Output storage: `Completed`

- Parser: `In progress`

- Rules / classification: `In progress`

- Full OCR improvement for scanned PDFs: `Deferred for now`



---

### 2. Project Structure

```text
REGLO/
├─ reglo/
│  ├─ pipeline/
│  │  ├─ __init__.py
│  │  ├─ downloader.py
│  │  ├─ extractor.py
│  │  ├─ models.py
│  │  ├─ ocr.py
│  │  └─ storage.py
│  │
│  ├─ sources/
│  │  └─ joradp/
│  │     ├─ __init__.py
│  │     ├─ parser.py  ##In progress
│  │     ├─ rules.py  ##In progress
│  │     └─ service.py
│  │
│  ├─ __init__.py
│  └─ cli.py
│
├─ CONTRIBUTING.md
├─ README.md
├─ documentation.md
├─ main.py
└─ requirements.txt
```
#### What each file is for

`reglo/pipeline/downloader.py`
Handles URL checks and PDF downloads.

`reglo/pipeline/extractor.py`
Handles direct text extraction and checks if OCR is needed.

`reglo/pipeline/ocr.py`
Handles OCR for scanned PDFs.

`reglo/pipeline/storage.py`
Builds file paths and saves extracted text.

`reglo/pipeline/models.py`
Stores result models used by the pipeline.

`reglo/sources/joradp/service.py`
Main JORADP service logic: URL generation, latest issue search, issue fetching.

`reglo/sources/joradp/parser.py`
Planned place for parsing text into articles and sections. Current status: in progress.

`reglo/sources/joradp/rules.py`
Planned place for source-specific rules. Current status: in progress.

`reglo/cli.py`
Command-line entrypoint. This is how the scraper is run.

`main.py`
Simple wrapper entrypoint.



---

### 3. Installation


#### Install Python packages with:

`pip install -r requirements.txt`

#### These are required for OCR and PDF image rendering:

```bash
sudo apt update

sudo apt install tesseract-ocr
sudo apt install tesseract-ocr-ara 
sudo apt install tesseract-ocr-fra
sudo apt install poppler-utils
```

#### Current requirements.txt:
```text
httpx==0.28.1
certifi==2025.7.9
PyMuPDF==1.27.1
pytesseract==0.3.13
pdf2image==1.17.0
```

---

### 4. How the Pipeline Works

#### Full flow
```text
Generate URL
→ Check if issue exists
→ Download PDF
→ Save raw PDF
→ Try direct text extraction
→ Check if OCR is needed
→ If needed, run OCR
→ Save extracted text
→ Return structured result to CLI / backend
```
#### Status by step

- Generate URL: `Completed`

- Check existence: `Completed`

- Download PDF: `Completed`

- Save raw file: `Completed`

- Direct text extraction: `Completed`

- OCR detection: `Completed`

- OCR fallback: `Completed (basic)`

- Save text: `Completed`

- Parsing into sections/articles: `In progress`

- Rules/classification: `In progress`

- Full scanned-PDF OCR improvement: `Deferred`


#### Important note

The current project decision is to focus first on non-scanned PDFs.
OCR still exists as a fallback, but improving OCR for old scanned PDFs is not the main task right now.


---

### 5. Functions Reference

*This section explains each important function, what it does, and where it is located.*

#### 5.1 url_exists( )

**File path:** `reglo/pipeline/downloader.py`

**Purpose:**
Checks if a URL exists.

**What it does:**

- sends a GET request to the URL

- if the server returns 200, the issue exists

- if the server returns 404, the issue does not exist

- if there is a timeout, SSL problem, or connection error, it retries

- if all retries fail, it raises an existence-check error


**Why it matters:**
This is used before downloading and during latest-issue search.

**Simple explanation:**

It asks the JORADP server: “Does this issue exist?”
If yes, continue. If not, stop. If the connection is unstable, retry before giving up.


---

#### 5.2 download_pdf( )

**File path**: `reglo/pipeline/downloader.py`

**Purpose:**
Downloads a PDF from JORADP and saves it locally.

**What it does:**

- sends a GET request to the issue URL

- follows redirects

- retries when there is a temporary error

- if the PDF is found, saves it to disk

- returns a structured result with success, path, status code, and error details if needed


**Simple explanation:**

It downloads the issue PDF and writes it to the correct folder.


---

#### 5.3 extract_text( )

**File path**: `reglo/pipeline/extractor.py`

**Purpose:**
Extracts text directly from a PDF using PyMuPDF.

**What it does:**

- opens the PDF

- loops through pages

- reads text from each page

- joins all page text into one string

- returns extraction result with status and text length


**Simple explanation:**

If the PDF already contains digital text, this function reads it directly without OCR.


---

#### 5.4 requires_ocr( )

**File path:** `reglo/pipeline/extractor.py`

**Purpose:**
Detects if a PDF needs OCR, which usually means the PDF is scanned.

**What it does:**

- opens the PDF

- checks the first two pages

- counts how much text is found

- counts how many images are found

- if there is enough text, it returns False

- if there is very little text and images exist, it returns True


**Simple explanation:**

This function tries to answer: “Is this a real text PDF, or just scanned images?”

**Example logic in plain words:**

if the first pages already have enough text, OCR is not needed 

if the first pages have almost no text but contain images, OCR is probably needed



---

#### 5.5 build_raw_path( )

**File path**: `reglo/pipeline/storage.py`

**Purpose:**
Builds the file path where the raw downloaded PDF will be stored.

**What it does:**

- uses year, issue number, language, and base directory

- creates a standard path like raw / language / year / filename.pdf


**Simple explanation:**

It decides where the original PDF should be saved.


---

#### 5.6 build_text_path( )

**File path:** `reglo/pipeline/storage.py`

**Purpose:**
Builds the file path where the extracted text file will be stored.

**What it does:**

- uses year, issue number, language, and base directory

- creates a standard path like txt / language / year / filename.txt


**Simple explanation:**

It decides where the extracted text should be saved.


---

#### 5.7 save_text( )

**File path**: `reglo/pipeline/storage.py`

**Purpose:**
Saves extracted text to disk.

**What it does:**

- creates parent folders if needed

- writes text as UTF-8


**Simple explanation:**

It takes the extracted text and stores it in a .txt file.


---

#### 5.8 ocr_pdf( )

**File path:** `reglo/pipeline/ocr.py`

**Purpose:**
Runs OCR on a scanned PDF.

**What it does:**

- converts the PDF into images using pdf2image

- chooses OCR language (ara or fra)

- runs Tesseract on each page image

- joins page text into one final string


**Simple explanation:**

If a PDF is scanned, this function reads the page images and tries to turn them into text.

**Current status:**
Works as a basic fallback. Not optimized yet.


---

#### 5.9 generate_url( )

**File path:** `reglo/sources/joradp/service.py`

**Purpose:**
Builds the JORADP issue URL from year, issue number, and language.

**What it does:**

- checks language config

- builds issue number with leading zeros

- returns the final JORADP FTP URL


**Simple explanation:**

It creates the exact link used to reach one issue PDF.

**Example output:**
https://www.joradp.dz/FTP/jo-arabe/2019/A2019082.pdf


---

#### 5.10 find_latest_issue( )

**File path:** `reglo/sources/joradp/service.py`

**Purpose:**
Finds the latest available issue number for a given year and language.

**What it does:**

- uses a binary-search style approach

- checks issue existence with fewer requests than a full scan

- stops safely if existence cannot be verified

- returns the latest known issue number


**Simple explanation:**

It searches for the highest issue number that exists for a year.

---

#### 5.11 fetch_issue( )

**File path**: `reglo/sources/joradp/service.py`

**Purpose:**
This is the main function that fetches one issue from start to finish.

**What it does:**

- generates the URL

- builds raw and text file paths

- checks if file already exists

- downloads the PDF if needed

- extracts text directly

- checks if OCR is needed

- optionally runs OCR

- saves final text

- returns a structured result dictionary


**Simple explanation:** 

This is the full “do everything for one issue” function.

**Typical returned info:**

- downloaded or skipped

- already exists or not

- text length

- OCR needed

- OCR used

- error details if something fails



---

#### 5.12 format_result( )

**File path:** `reglo/cli.py`

**Purpose:**
Formats the issue result into a clean human-readable CLI line.

**What it does:**

- reads result fields

- decides status: downloaded, skipped, or error

- shows OCR needed / OCR used

- shows text length

- adds error reason if needed


**Simple explanation:**

Instead of printing raw Python dictionaries, it prints a clean summary line.

**Example output:**

Issue 082 | Status: DOWNLOADED | OCR Needed: NO | OCR Used: NO | Chars: 15432


---

#### 5.13 main( )

**File path:** `reglo/cli.py`

**Purpose:**
Main CLI entrypoint.

**What it does:**

- parses command-line arguments

- supports commands like issue, range, and latest

- calls the correct service functions

- prints results to the terminal


**Simple explanation:**

This is the function that runs when you use the scraper from terminal.


---

### 6. Commands

#### 6.1 Find the latest issue for a year

`python -m reglo.cli latest --year 2019 --language ar`

**What it does:**

- searches for the latest issue number for that year and language


**Expected result:**

`latest issue for 2019 (ar) is: 82`


---

#### 6.2 Download one issue

`python -m reglo.cli issue --year 2019 --number 82 --language ar`

**What it does:**

- downloads one issue

- extracts text

- runs OCR only if needed and enabled


**Expected result:**

`Issue 082 | Status: DOWNLOADED | OCR Needed: NO | OCR Used: NO | Chars: 15432`


---

#### 6.3 Download a range of issues

`python -m reglo.cli range --year 2019 --start 1 --end 5 --language ar`

**What it does:**

- loops from issue 1 to issue 5

- fetches each issue

- prints one result per issue


**Expected result:**
```bash
Issue 001 | Status: DOWNLOADED | OCR Needed: NO | OCR Used: NO | Chars: 14321

Issue 002 | Status: SKIPPED | OCR Needed: NO | OCR Used: NO | Chars: 14200 | Reason: already exists

....
```


---

#### 6.4 Force re-download and reprocessing

`python -m reglo.cli issue --year 2019 --number 82 --language ar --force`

**What it does:**

- ignores existing saved file

- downloads and processes the issue again


**Simple explanation:**

`--force`: do not skip if the file already exists.


---

#### 6.5 Control OCR behavior

- **Ask before OCR**

`python -m reglo.cli issue --year 1998 --number 1 --language ar --ocr ask`

- **Run OCR automatically**

`python -m reglo.cli issue --year 1998 --number 1 --language ar --ocr auto`

- **Do not run OCR**

`python -m reglo.cli issue --year 1998 --number 1 --language ar --ocr none`

**What each one means:**

`ask`: ask user before running OCR

`auto`: run OCR automatically if needed

`none`: never run OCR



---

### 7. Output Meaning

#### Common status values

`DOWNLOADED`
The issue was downloaded and processed now.

`SKIPPED`
The file already existed, so it was not downloaded again.

`ERROR`
Something failed during existence check, download, or extraction.


#### OCR fields

`OCR Needed: YES`
The scraper thinks the PDF is scanned.

`OCR Used: YES`
OCR actually ran.

`OCR Needed: YES` + `OCR Used: NO`
OCR was detected as needed, but was not run because of settings or flow.


#### Chars

`Chars: 15432`
Number of characters in final extracted text.



---

### 8. Error Reference

`Issue does not exist`

**Meaning:**

- the server returned 404

- this issue number is not available for that year/language


**What to do:**

- check the issue number

- use `latest` to know the highest available issue



---

`Server error XXX`

**Meaning:**

- the server returned a non-200, non-404 response

- example: 500, 503


**What to do:**

- try again later

- server may be unstable



---

`Timeout`

**Meaning:**

- the request took too long


**What to do:**

- retry later

- check internet connection



---

#### Request error Meaning:

- general connection problem

- can include SSL errors, DNS errors, or network failures


Example:

`Request error: ConnectError: [SSL: CERTIFICATE_VERIFY_FAILED] ...`

**What it means in simple words:**

- Python could not complete a safe HTTPS connection for that request

- this can happen sometimes even if other requests work


**What to do:**

- retry

- check certifi / system certificates

- keep retry logic enabled



---

`Could not verify existence ... after retries`

**Meaning:**

- the scraper tried to check if a URL exists, but the request failed every time

- it does not mean the issue definitely does not exist


**Why this matters:**

- existence check failure is different from confirmed 404

- this is handled safely to avoid wrong latest-issue results



---

### 9. Current Limitations

- OCR exists but is still basic

- old scanned PDFs are not the main priority right now

- parser is not finished yet

- rules/classification are not finished yet

- full structured extraction is still in progress


**This means the scraper is already good for:**

- downloading

- extracting text from non-scanned PDFs

- saving output

- supporting backend integration


**But it is not fully finished yet for:**

- deep legal parsing

- classification

- advanced scanned-PDF handling



---

### 10. Next Steps

#### Completed

- downloader

- latest issue detection

- direct text extraction

- OCR fallback

- output storage

- CLI formatting


#### In progress

- parser

- rules

- full structured extraction


#### Planned next

- implement parsing into sections / articles

- add source-specific rules

- standardize backend output payload

- add hashing/versioning if not already integrated in backend flow

- improve scanned-PDF handling later if needed



---

### 11. Quick Start

**Find latest issue**

`python -m reglo.cli latest --year 2019 --language ar`

**Download one issue**

`python -m reglo.cli issue --year 2019 --number 82 --language ar`

**Download range**

`python -m reglo.cli range --year 2019 --start 1 --end 5 --language ar`

**Force re-run**

`python -m reglo.cli issue --year 2019 --number 82 --language ar --force`
