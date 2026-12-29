import katex from 'katex'
import 'katex/dist/katex.min.css'
export default function Formule({ tex, bloc }: { tex: string; bloc?: boolean }) {
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { displayMode: bloc, throwOnError: false, trust: false }) }} />
}
