// 맥 앱 창(app.m)과 Go(main.go) 사이. Go → 창 함수는 어느 스레드에서 불러도 되고(안에서 메인 스레드로 넘김),
// 창 → Go 콜백(goReady·goMessage… main.go //export)은 메인 스레드에서 불린다.
#ifndef DC_APP_H
#define DC_APP_H

void dcRun(const char *inject, const char *testInject, int debug); // 창을 만들고 NSApp run (돌아오지 않음)
void dcWake(void);                       // 메인 스레드에서 goRunQueued를 한 번
void dcLoadURL(const char *url);
void dcLoadHTML(const char *html);
void dcEval(const char *js);
void dcEvalResult(const char *js, int id); // 결과는 goEvalDone(id, 글)
void dcSnapshot(const char *path, int id); // 화면을 PNG로 → goSnapDone(id, ok)
int dcOpenURL(const char *url);          // 기본 브라우저로
void dcToggleFull(void);
void dcFront(void);

#endif
