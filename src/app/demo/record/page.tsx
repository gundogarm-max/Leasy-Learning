import Link from "next/link";
import { Brand } from "@/components/shell";
import { LocalMediaStudio } from "@/components/local-media-studio";
export const metadata={title:"Local recording demo | Leasy Learning",robots:{index:false,follow:false}};
/** Standalone local-only demo: no database, provider or upload calls. */
export default function RecordingDemo(){
  return <><a className="skip" href="#main">Skip to content</a><header className="landing-header"><div className="landing-width landing-nav"><Brand/><Link href="/">Back to Leasy Learning</Link></div></header><main id="main" className="landing-width lp-demo-main"><div className="media-demo"><h1>Create training video</h1><LocalMediaStudio/></div></main></>;
}
