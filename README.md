<br />
<div align="center">

  <h1 align="center">JULOG</h1>

  <p align="center">
    <strong>개인 개발 블로그</strong>
    <br />
    <br />
    <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,md">
    <br />
    <br />
    <strong>Next.js • React • TailwindCSS • MDX</strong>
  </p>

</div>

<br/>

## About The Project

**JULOG**는 개인 개발 블로그입니다.

글은 레포 안의 MDX 파일로 관리하고, 모든 페이지를 빌드 때 정적으로 생성합니다.

[자세한 내용은 여기를 클릭 해주세요](https://blog.jongung.com/blog/tistory-to-julog)

<br />

## 주요 기능

| 기능           | 설명                                        |
| -------------- | ------------------------------------------- |
| **MDX 글 관리** | `content/posts/*.mdx` 파일 기반, 빌드 때 정적 생성 |
| **MDX 지원**   | 코드 하이라이팅, GFM 마크다운 확장          |
| **다크 모드**  | next-themes 기반 테마 전환                  |
| **SEO 최적화** | 동적 OG 이미지, sitemap, robots.txt         |

<br />

## 새 글 쓰는 법

1. `content/posts/<slug>.mdx` 파일을 만듭니다. 파일 이름이 곧 주소(`/blog/<slug>`)이고, 영문 소문자·숫자·하이픈만 씁니다. 이미 공개된 글의 파일 이름은 바꾸지 마세요(주소가 바뀝니다).
2. 맨 위에 frontmatter를 씁니다.

   ```yaml
   ---
   title: "글 제목"
   slug: "my-new-post"          # 파일 이름과 같아야 함 (다르면 빌드 실패)
   description: "목록·검색·공유 미리보기에 나오는 한두 문장 요약"
   date: "2026-12-01"           # YYYY-MM-DD, 목록은 이 날짜 최신순
   author: "신종웅"              # 생략하면 신종웅
   tags: ["Frontend", "회고록"]  # 태그 페이지 /tag/<소문자 태그>가 자동 생성됨
   image: "/posts/my-new-post/1.webp"  # 목록 썸네일·OG 이미지 (생략하면 자동 OG 이미지)
   draft: true                  # 선택: true면 사이트에 나오지 않음. 공개할 때 지우기
   ---
   ```

3. 이미지는 `public/posts/<slug>/`에 넣고 본문에서 `![대체 텍스트](/posts/<slug>/2.webp "캡션")`처럼 씁니다. 따옴표 안 텍스트는 이미지 아래 캡션으로 나옵니다.
   - 이미지 변환 서버(`/_next/image`)를 쓰지 않으므로 **올리기 전에 직접 줄여 주세요**: webp, 가로 최대 1600px 안팎. gif/svg는 원본 그대로 둡니다.
4. 본문은 마크다운(GFM)입니다. 줄바꿈 한 번이 그대로 줄바꿈이 되고, 빈 줄을 하나 더 띄우고 싶으면 `&nbsp;`만 있는 줄을 씁니다.
   - 코드 블록은 ```` ```ts ```` 처럼 언어를 적으면 하이라이트·복사 버튼이 붙습니다.
   - 유튜브 링크만 한 줄에 단독으로 두면 영상 임베드로 바뀝니다: `[영상 제목](https://www.youtube.com/watch?v=...)`
   - 표는 GFM 표 문법, 밑줄은 `<u>텍스트</u>`를 씁니다. `{`, `}`, `<`는 MDX 문법이라 본문 글자로 쓰려면 `\{`, `\}`, `&lt;`로 적습니다.
5. `pnpm dev`로 확인하고, `pnpm build`가 통과하면 PR을 올립니다. main에 머지되면 Vercel이 다시 빌드해 배포합니다.
