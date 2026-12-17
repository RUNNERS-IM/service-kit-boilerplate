import { pages } from "../../../data";
import { Sample } from "./sample";
export const generateStaticParams = () => pages.map(({slug}) => ({slug}));
export default async function Page({params}:{params:Promise<{slug:string}>}) {
  const {slug} = await params;
  const index = pages.findIndex(p => p.slug === slug);
  return <Sample page={pages[index]} next={pages[(index+1)%pages.length]} />;
}
