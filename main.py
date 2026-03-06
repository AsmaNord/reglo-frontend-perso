from joradp_downloader.joradp_service import download_issue


def main():

    result = download_issue(2026, 5)

    print(result)


if __name__ == "__main__":
    main()
