import { parseYoutubeVideoID } from "../frontend/src/youtube.ts";
import { test } from "vitest";

test("parseYoutubeVideoID accepts supported YouTube URL formats", () => {
    const urls = [
        ["https://www.youtube.com/watch?v=video-123", "video-123"],
        ["https://music.youtube.com/watch?v=video-123", "video-123"],
        ["https://youtu.be/video-123?t=10", "video-123"],
        ["https://www.youtube.com/shorts/video-123?feature=share", "video-123"],
        ["https://www.youtube.com/embed/video-123", "video-123"],
        ["https://www.youtube-nocookie.com/embed/video-123?rel=0", "video-123"],
        ["https://youtube-nocookie.com/embed/video-123/", "video-123"],
    ];

    for (const [url, expected] of urls) {
        if (parseYoutubeVideoID(url) !== expected) {
            throw new Error(`expected ${url} to return ${expected}`);
        }
    }
});

test("parseYoutubeVideoID rejects malformed and unsupported URLs", () => {
    for (const url of [
        "", "video-123", "https://example.com/watch?v=video-123", "https://youtube.com/shorts/", "https://youtube.com/watch",
        "https://www.youtube-nocookie.com/embed/",
        "https://youtube.com.evil.example/watch?v=video-123",
        "https://youtube-nocookie.com.evil.example/embed/video-123",
        "https://notyoutube-nocookie.com/embed/video-123",
        "https://youtu.be.evil.example/video-123",
    ]) {
        if (parseYoutubeVideoID(url) !== null) {
            throw new Error(`expected ${url} to be rejected`);
        }
    }
});
