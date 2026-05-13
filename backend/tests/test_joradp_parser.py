from pathlib import Path
import unittest

from reglo.sources.joradp.fr_issue import build_issue_pages
from reglo.sources.joradp.fr_parser_utils import extract_nature_reference_date
from reglo.sources.joradp.fr_pipeline import (
    build_records_from_issue_text,
    inspect_issue_structure,
)
from reglo.sources.joradp.official_vocab import find_official_authority


SAMPLE_ISSUE_PATH = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2020/F2020020.txt"
)
MODERN_HEADER_ISSUE_PATH = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2026/F2026033.txt"
)


class JoradpFrenchParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sample_text = SAMPLE_ISSUE_PATH.read_text(encoding="utf-8")
        cls.pages = build_issue_pages(cls.sample_text)
        cls.structured_issue = inspect_issue_structure(cls.sample_text)
        cls.records = build_records_from_issue_text(cls.sample_text, 2020)

    def test_page_zoning_uses_cover_sommaire_and_body(self):
        zones = [(page.page_number, page.zone) for page in self.pages[:5]]
        self.assertEqual(
            zones,
            [
                (None, "cover"),
                (2, "sommaire"),
                (3, "sommaire"),
                (4, "sommaire"),
                (5, "body"),
            ],
        )

    def test_heading_detection_finds_major_sections_and_authorities(self):
        nature_events = [
            event.value
            for event in self.structured_issue.events
            if event.event_type == "nature_heading"
        ]
        authority_events = [
            event.value
            for event in self.structured_issue.events
            if event.event_type == "authority_heading"
        ]

        self.assertEqual(
            nature_events,
            [
                "LOIS",
                "DECRETS",
                "DECISIONS INDIVIDUELLES",
                "ARRETES, DECISIONS ET AVIS",
            ],
        )
        self.assertIn("MINISTERE DE L'INTERIEUR", authority_events)
        self.assertIn("MINISTERE DE LA SANTE", authority_events)
        self.assertIn(
            "MINISTERE DE LA PECHE ET DES PRODUCTIONS HALIEUTIQUES", authority_events
        )

    def test_authority_normalization_handles_noisy_heading_variants(self):
        authority = find_official_authority(
            "MINISTERE DE DE LA SANTE, DE LA POPULATION ET DE LA REFORME HOSPITALIERE"
        )
        self.assertIsNotNone(authority)
        self.assertEqual(authority["key"], "ministere_sante")
        self.assertEqual(authority["label"], "MINISTERE DE LA SANTE")

    def test_authority_normalization_ignores_short_ocr_noise(self):
        self.assertIsNone(find_official_authority("N"))
        self.assertIsNone(find_official_authority("A A"))

        authority = find_official_authority("MINISTERE DE L'ENSEIGNEMENT SUPERIEUR")
        self.assertIsNotNone(authority)
        self.assertEqual(
            authority["key"], "ministere_enseignement_superieur_recherche"
        )

    def test_nature_normalization_handles_plural_individual_decrees(self):
        nature_entry, reference, text_date = extract_nature_reference_date(
            "Décrets exécutifs du 27 Rajab 1441 correspondant au 22 mars 2020 mettant fin aux fonctions de directeurs des transmissions nationales de wilayas."
        )
        self.assertIsNotNone(nature_entry)
        self.assertEqual(nature_entry["key"], "decret_executif")
        self.assertIsNone(reference)
        self.assertIn("22 mars 2020", text_date)

    def test_sample_issue_segmentation_and_page_mapping_are_stable(self):
        self.assertEqual(len(self.records), 35)

        first_record = self.records[0]
        self.assertEqual(first_record.text_reference, "20-01")
        self.assertEqual(first_record.page_start, 5)
        self.assertEqual(first_record.page_end, 8)

        decree_record = next(
            record for record in self.records if record.text_reference == "20-82"
        )
        self.assertEqual(
            decree_record.institution_or_ministry,
            "MINISTERE DE LA PECHE ET DES PRODUCTIONS HALIEUTIQUES",
        )
        self.assertEqual(decree_record.sector, "PECHE")
        self.assertEqual(decree_record.page_start, 10)

    def test_sector_propagation_from_ministry_heading(self):
        adrar_record = next(
            record
            for record in self.records
            if "wilaya d' Adrar" in (record.title or "")
        )
        self.assertEqual(
            adrar_record.institution_or_ministry, "MINISTERE DE L'INTERIEUR"
        )
        self.assertEqual(adrar_record.sector, "INTERIEUR ET COLLECTIVITES LOCALES")
        self.assertEqual(adrar_record.page_start, 23)
        self.assertEqual(adrar_record.page_end, 23)

    def test_body_citations_do_not_open_false_records(self):
        false_titles = [
            record.title
            for record in self.records
            if "le present arrete a pour objet" in (record.normalized_title or "")
        ]
        self.assertEqual(false_titles, [])

    def test_page_splitter_handles_number_before_header_layout(self):
        text = MODERN_HEADER_ISSUE_PATH.read_text(encoding="utf-8")
        pages = build_issue_pages(text)
        records = build_records_from_issue_text(text, 2026)

        self.assertGreater(len(pages), 10)
        self.assertEqual(pages[0].zone, "cover")
        self.assertEqual(pages[1].page_number, 2)
        self.assertNotEqual(pages[1].zone, "cover")
        self.assertGreaterEqual(len(records), 50)


if __name__ == "__main__":
    unittest.main()
