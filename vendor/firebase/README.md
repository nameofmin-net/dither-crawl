# Firebase JS SDK 12.19.0 (Apache-2.0)

`firebase-app.js`, `firebase-auth.js` — npm `firebase@12.19.0`의 CDN용 ESM 파일을 그대로 가져옴.
바꾼 것: `firebase-auth.js`가 부르는 주소를 gstatic 대신 `./firebase-app.js`로, 맨 끝 `sourceMappingURL` 줄 삭제.
cloud.js가 구글 로그인 때만 `import()`로 읽는다. 라이선스: Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0), © Google LLC.
