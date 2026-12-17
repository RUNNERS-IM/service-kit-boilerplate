"use client";
import { useState } from "react";
import { FlowCanvas } from "@runners/flow";
import { lane } from "../data";
export default function Page() {
  const [dark, setDark] = useState(false);
  return <main className={dark ? "dark" : ""}><header><h1>자료 안내 흐름판</h1>
    <button onClick={() => setDark(!dark)}>{dark ? "밝게 보기" : "어둡게 보기"}</button></header>
    <FlowCanvas lane={lane} labels={{download:"사진 받기"}} /></main>;
}
