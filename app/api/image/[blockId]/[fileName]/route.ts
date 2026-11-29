import { NextResponse } from "next/server";
import sharp from "sharp";

// 이미지 변환을 위해 Node 런타임 사용 (sharp 사용 가능)
export const runtime = "nodejs";

// 응답 이미지 최대 폭과 webp 품질. 응답은 CDN에 장기 캐시되므로 이미지마다 한 번만 변환된다.
const MAX_WIDTH = 1600;
const WEBP_QUALITY = 80;
// 정적 래스터 포맷만 변환한다. gif·svg 및 애니메이션 이미지는 원본 그대로 전달한다.
const RESIZABLE_FORMATS = new Set(["jpeg", "png", "webp", "avif", "tiff", "heif"]);

// BodyInit은 ArrayBuffer 기반 뷰만 받으므로(TS 5.9 lib.dom) 타입을 Uint8Array<ArrayBuffer>로 고정
async function shrinkImage(
  original: Buffer<ArrayBuffer>,
  originalContentType: string
): Promise<{ body: Uint8Array<ArrayBuffer>; contentType: string }> {
  const passthrough = { body: original, contentType: originalContentType };
  try {
    const meta = await sharp(original, { failOn: "none" }).metadata();
    if (!meta.format || !RESIZABLE_FORMATS.has(meta.format)) return passthrough;
    if ((meta.pages ?? 1) > 1) return passthrough; // 애니메이션 webp/png 등

    const resized = await sharp(original, { failOn: "none" })
      .rotate() // EXIF 방향 반영 (webp 변환 시 메타데이터가 빠지므로)
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();

    // 이미 작은 이미지라 변환 결과가 더 크면 원본 유지
    if (resized.length >= original.length && (meta.width ?? 0) <= MAX_WIDTH) {
      return passthrough;
    }
    return { body: new Uint8Array(resized), contentType: "image/webp" };
  } catch (e) {
    // 변환 실패 시 원본 그대로 전달
    console.error("이미지 변환 실패, 원본 전달:", e);
    return passthrough;
  }
}

// 메모리 캐시 (서버 재시작 시까지 유지). key = blockId
const urlCache = new Map<string, { url: string; expiry: number }>();

const NOTION_API_BASE = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

async function resolveSignedUrlFromBlock(
  blockId: string
): Promise<string | null> {
  try {
    const cached = urlCache.get(blockId);
    const now = Date.now();
    if (cached && now < cached.expiry) return cached.url;

    const token = process.env.NOTION_TOKEN;
    if (!token) {
      console.error("NOTION_TOKEN is not set");
      return null;
    }

    const res = await fetch(`${NOTION_API_BASE}/blocks/${blockId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        Accept: "application/json",
      },
      // small timeout guard via signal if needed (left simple)
      cache: "no-store",
    });

    if (!res.ok) {
      console.error(`Notion API error: ${res.status} ${res.statusText}`);
      return null;
    }
    const data = await res.json();
    const type = data.type as string | undefined;

    let url: string | null = null;
    if (type === "image" && data.image) {
      if (data.image.type === "file") url = data.image.file?.url ?? null;
      else if (data.image.type === "external")
        url = data.image.external?.url ?? null;
    } else if (type === "file" && data.file) {
      if (data.file.type === "file") url = data.file.file?.url ?? null;
      else if (data.file.type === "external")
        url = data.file.external?.url ?? null;
    } else if (type === "pdf" && data.pdf) {
      if (data.pdf.type === "file") url = data.pdf.file?.url ?? null;
      else if (data.pdf.type === "external")
        url = data.pdf.external?.url ?? null;
    } else if (type === "video" && data.video) {
      if (data.video.type === "file") url = data.video.file?.url ?? null;
      else if (data.video.type === "external")
        url = data.video.external?.url ?? null;
    }

    if (!url) return null;

    // 55분 캐시 저장 (Notion URL은 1시간 전후 만료)
    urlCache.set(blockId, { url, expiry: now + 55 * 60 * 1000 });
    return url;
  } catch (e) {
    console.error("resolveSignedUrlFromBlock error", e);
    return null;
  }
}

function successHeaders(contentType: string) {
  return {
    "Content-Type": contentType,
    // 더 긴 캐시 시간과 효율적인 stale-while-revalidate로 캐시 히트율 향상
    "Cache-Control":
      "public, s-maxage=31536000, max-age=31536000, immutable, stale-while-revalidate=2592000", // 30일 stale
    // Accept 헤더만으로 Vary하여 캐시 효율성 극대화
    Vary: "Accept",
    // 이미지 최적화 힌트
    "Accept-CH": "DPR, Width, Viewport-Width",
  } as Record<string, string>;
}

function errorHeaders() {
  return {
    "Cache-Control": "public, s-maxage=60, max-age=60",
    Vary: "Accept",
  } as Record<string, string>;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ blockId: string; fileName?: string }> }
) {
  try {
    const { blockId } = await context.params;

    const notionImageUrl = await resolveSignedUrlFromBlock(blockId);
    if (!notionImageUrl) {
      return new NextResponse("이미지를 찾을 수 없습니다", {
        status: 404,
        headers: errorHeaders(),
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const imageResponse = await fetch(notionImageUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept: "image/*,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      clearTimeout(timeoutId);

      if (!imageResponse.ok) {
        console.error(
          `이미지 다운로드 실패: ${imageResponse.status} ${imageResponse.statusText}`
        );
        return new NextResponse("이미지 다운로드 실패", {
          status: 502,
          headers: errorHeaders(),
        });
      }

      const originalArrayBuffer = await imageResponse.arrayBuffer();
      const originalBuffer = Buffer.from(originalArrayBuffer);
      const originalContentType =
        imageResponse.headers.get("content-type") || "image/jpeg";

      // 노션 이미지는 /_next/image를 거치지 않으므로(unoptimized) 여기서 한 번 줄여서 전달합니다.
      const { body, contentType } = await shrinkImage(
        originalBuffer,
        originalContentType
      );
      return new NextResponse(body, {
        headers: successHeaders(contentType),
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError instanceof Error && fetchError.name === "AbortError") {
        console.error("이미지 다운로드 타임아웃:", notionImageUrl);
        return new NextResponse("이미지 다운로드 타임아웃", {
          status: 504,
          headers: errorHeaders(),
        });
      }
      console.error("이미지 fetch 오류:", fetchError);
      return new NextResponse("이미지 다운로드 실패", {
        status: 502,
        headers: errorHeaders(),
      });
    }
  } catch (error) {
    console.error("이미지 프록시 오류:", error);
    return new NextResponse("서버 오류", {
      status: 500,
      headers: errorHeaders(),
    });
  }
}
