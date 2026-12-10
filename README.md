# ROSSIYA TOOLKIT

러시아 제국 배경 모의전 운영진을 위한 역사 자료 조사, 게임 날짜 관리, 경제 계산 및 예산 편성 도구입니다. 일반 플레이어 포털이 아닌 운영진 전용 화면입니다.

## 미리보기

`npm install` 후 `npm run dev`로 실행합니다. Supabase 연결값이 없는 개발 미리보기에서는 **미리보기 열기**를 눌러 도구를 시험할 수 있습니다. 미리보기 데이터는 현재 브라우저에만 저장되며 운영진과 공유되지 않습니다.

현재 프로젝트 소유자는 Supabase 연결을 보류했습니다. 따라서 실제 운영진 로그인과 공동 저장은 사용할 수 없으며, GitHub Pages 워크플로도 필요한 Supabase Actions 변수 두 개가 등록되기 전에는 배포를 건너뜁니다. 이 도구는 운영진 전용으로 설계되었으므로, 연결 없이 공개 무로그인 사이트로 바꾸어 게시하지 않습니다.

## 운영진 계정과 온라인 저장

1. Supabase 프로젝트를 준비하고 `supabase/migrations/20261210000000_initial.sql`을 적용합니다.
2. Supabase Auth에서 운영진 사용자를 생성합니다. 신규 프로필은 기본적으로 대기 상태라 권한이 없습니다.
3. 프로젝트 SQL 편집기에서 승인할 이메일에 대해 실행합니다.

   ```sql
   update public.profiles
   set role = 'admin', active = true
   where email = '운영진이메일@example.com';
   ```

4. 로컬 `.env.local`에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_ANON_KEY`를 설정합니다. 배포용으로는 GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에 같은 이름을 등록합니다.
5. GitHub Pages 배포는 `main` 브랜치에 변경을 올리면 실행됩니다. 저장소의 Pages 설정에서 배포 원본으로 GitHub Actions를 선택합니다.

브라우저에는 Supabase 공개용 anon/publishable key만 사용합니다. service role key 또는 데이터베이스 비밀번호를 프런트엔드 변수나 저장소에 넣지 마세요. 모든 업무 자료 테이블은 RLS로 보호되며, 활성 운영진만 접근할 수 있습니다.

## 보관과 백업

로그인한 운영진은 같은 온라인 작업 공간을 공유합니다. 입력 초안은 잠시 입력을 멈춘 뒤 자동 저장되고, 날짜 변경 기록과 예산 버전은 별도 기록으로 남습니다. 자료 보관함에서 전체 JSON 백업을 내보내고 복원할 수 있습니다. 미리보기 기록은 온라인 자료와 분리되어 있습니다.

역사 검색은 Wikipedia의 무료 MediaWiki Action API를 이용합니다. 검색 조건은 검색어 보완용이며, 결과의 날짜·사실 관계·영향은 반드시 원문과 추가 출처로 확인해야 합니다.
