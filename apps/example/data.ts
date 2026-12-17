import type { Lane } from "@runners/flow";
export const pages = [
  {slug:"start", name:"첫 화면", body:"자료를 찾아보고 궁금한 점을 남길 수 있습니다."},
  {slug:"list", name:"자료 목록", body:"살펴볼 자료를 선택하세요."},
  {slug:"detail", name:"자료 상세", body:"자료의 내용과 이용 방법을 확인하세요."},
  {slug:"contact", name:"문의", body:"질문에 필요한 정보를 확인하세요."},
  {slug:"error", name:"문의 오류", body:"문의 내용을 입력한 뒤 다시 시도해 주세요."},
];
const screens = pages.map(p => ({ name:p.name, url:"/screens/"+p.slug+"/", h:800 }));
export const lane: Lane = {
  brand:"example", tab:"서비스", title:"자료 안내", host:"",
  steps:[screens], tabs:[{name:"자료 찾기", main:screens.slice(0,4).map(p=>p.url),
  branches:[{at:screens[3].url, urls:[screens[4].url]}]}]
};
