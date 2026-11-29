import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { cache } from "react";

// 글은 content/posts/<slug>.mdx 에 있고, 파일 이름이 곧 URL(/blog/<slug>)입니다.
const POSTS_DIR = path.join(process.cwd(), "content", "posts");
const DEFAULT_AUTHOR = "신종웅";

export interface PostMeta {
  slug: string;
  title: string;
  date: string; // 'YYYY-MM-DD'
  description: string;
  author: string;
  image?: string; // 대표(썸네일) 이미지, 예: /posts/<slug>/1.webp
  tags?: string[];
  draft?: boolean; // true면 목록·빌드에서 제외
}

export interface Post {
  meta: PostMeta;
  content: string;
}

function toDateString(value: unknown, file: string): string {
  // YAML에서 따옴표 없이 쓴 날짜는 Date 객체로 읽히므로 둘 다 처리
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  throw new Error(`${file}: frontmatter "date"는 YYYY-MM-DD 형식이어야 합니다.`);
}

function readPostFile(fileName: string): Post {
  const file = path.join(POSTS_DIR, fileName);
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const slug = fileName.replace(/\.mdx$/, "");

  for (const key of ["title", "description", "date"] as const) {
    if (!data[key]) {
      throw new Error(`${fileName}: frontmatter "${key}"가 비어 있습니다.`);
    }
  }
  if (data.slug && data.slug !== slug) {
    throw new Error(
      `${fileName}: frontmatter slug(${data.slug})와 파일 이름이 다릅니다. 파일 이름을 slug로 맞춰 주세요.`
    );
  }

  return {
    meta: {
      slug,
      title: String(data.title),
      date: toDateString(data.date, fileName),
      description: String(data.description),
      author: data.author ? String(data.author) : DEFAULT_AUTHOR,
      image: data.image ? String(data.image) : undefined,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      draft: data.draft === true,
    },
    content,
  };
}

const getAllPosts = cache((): Post[] => {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".mdx"))
    .map(readPostFile)
    .filter((p) => !p.meta.draft)
    .sort((a, b) => (a.meta.date < b.meta.date ? 1 : -1));
});

// 모든 공개 글 메타데이터 (최신순)
export async function getAllPostsMeta(): Promise<PostMeta[]> {
  return getAllPosts().map((p) => p.meta);
}

// 글 상세 (메타데이터 + MDX 본문)
export async function getPostBySlug(slug: string): Promise<Post | null> {
  return getAllPosts().find((p) => p.meta.slug === slug) ?? null;
}

// 태그로 글 목록 (대소문자 무시)
export async function getPostsByTag(tag: string): Promise<PostMeta[]> {
  const t = tag.toLowerCase();
  return (await getAllPostsMeta()).filter((post) =>
    post.tags?.some((postTag) => postTag.toLowerCase() === t)
  );
}

// 모든 고유 태그 (정렬)
export async function getAllUniqueTags(): Promise<string[]> {
  const tags = (await getAllPostsMeta()).flatMap((post) => post.tags ?? []);
  return [...new Set(tags)].sort();
}
