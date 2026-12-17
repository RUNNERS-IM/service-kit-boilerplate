"use client";
import { useState, useEffect } from "react";
type Page = {name:string; slug:string; body:string};
export function Sample({page, next}:{page:Page; next:Page}) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(new URLSearchParams(location.search).get("mode") === "dark"), []);
  return <article className="sample" data-dark={dark}><h1>{page.name}</h1><p>{page.body}</p>
    <a href={"/screens/"+next.slug+"/"+(dark ? "?mode=dark" : "")}>{next.name}</a></article>;
}
