from joradp_downloader.joradp_service import fetch_issue


def main():

    result = fetch_issue(2026, 5)

    print(result)


if __name__ == "__main__":
    main()
