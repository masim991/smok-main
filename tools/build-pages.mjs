// Writes the two web pages the app stores ask for, from the texts of the app, so they always say the same.
//   node tools/build-pages.mjs                      drafts, marked as such
//   node tools/build-pages.mjs "NAME" "CONTACT"     for release; also change the operator line in locales/*.json
// Output: site/privacy.html and site/delete-account.html. Nothing is published.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const [name, contact] = process.argv.slice(2)
if (Boolean(name) !== Boolean(contact)) throw new Error('Give both the name and the contact, or neither')
const root = new URL('../', import.meta.url)
const read = file => JSON.parse(readFileSync(new URL(file, root), 'utf8').replace(/^\uFEFF/, ''))
const app = read('app.json').expo.name
const esc = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const list = (items, tag = 'ul') => `<${tag}>${items.map(item => `<li>${esc(item)}</li>`).join('')}</${tag}>`

const words = {
  ko: {
    draft: '초안: 운영자 이름과 연락처가 아직 없어요. 이대로 공개하지 마세요.',
    operator: `운영자: ${name}. 연락처: ${contact}`,
    title: `${app} 계정 삭제`,
    inApp: '앱에서 삭제하기',
    steps: s => [`${app} 앱을 열고 로그인해요.`, `아래쪽의 '${s.title}' 탭을 눌러요.`, `'${s.account}'에서 '${s.deleteAccount}'를 눌러요.`, `확인 창에서 '${s.deleteConfirmYes}'를 눌러요.`],
    without: '앱을 이미 지웠다면',
    ask: `가입할 때 쓴 이메일에서 삭제를 요청하는 메일을 보내 주세요. 받는 곳: ${contact ?? '(연락처)'}. 본인인지 확인한 뒤 지워요.`,
    what: '지워지는 것',
  },
  en: {
    draft: 'Draft: the operator name and contact are missing. Do not publish it like this.',
    operator: `Operator: ${name}. Contact: ${contact}`,
    title: `Delete your ${app} account`,
    inApp: 'In the app',
    steps: s => [`Open ${app} and sign in.`, `Tap the ${s.title} tab at the bottom.`, `Under ${s.account}, tap ${s.deleteAccount}.`, `Tap ${s.deleteConfirmYes} to confirm.`],
    without: 'If you no longer have the app',
    ask: `Write to ${contact ?? '(contact)'} from the email address of your account. It is deleted once we have checked that it is yours.`,
    what: 'What is deleted',
  },
}

const page = (title, parts) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root { color-scheme: light dark }
body { max-width: 42rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; font: 1.0625rem/1.65 system-ui, sans-serif }
h1 { font-size: 1.75rem; line-height: 1.3 } h2 { font-size: 1.25rem; margin-top: 2rem } li { margin: .4rem 0 }
section + section { margin-top: 4rem; border-top: 1px solid; padding-top: 1rem }
.draft { border: 2px solid; padding: .75rem 1rem; font-weight: 700 }
</style>
</head>
<body>
<nav><a href="#ko">한국어</a> · <a href="#en" lang="en">English</a></nav>
${parts}
</body>
</html>
`
const build = body => ['ko', 'en'].map(lang => {
  const texts = read(`locales/${lang}.json`)
  return `<section id="${lang}" lang="${lang}">\n${body(texts, words[lang])}\n</section>`
}).join('\n')
const top = (title, w) => `<h1>${esc(title)}</h1>\n${name ? `<p>${esc(w.operator)}</p>` : `<p class="draft">${esc(w.draft)}</p>`}`

const privacy = build(({ info: { privacy: p } }, w) => [
  top(`${app} ${p.title}`, w),
  ...p.sections.map((section, i) => {
    // The last line of the first section says that the operator is not named yet.
    const lines = i === 0 && name ? section.body.slice(0, -1) : section.body
    return `<h2>${esc(section.title)}</h2>\n${list(lines)}`
  }),
].join('\n'))
const removal = build(({ info, settings }, w) => [
  top(w.title, w),
  `<h2>${esc(w.inApp)}</h2>`, list(w.steps(settings), 'ol'),
  `<h2>${esc(w.without)}</h2>`, `<p>${esc(w.ask)}</p>`,
  `<h2>${esc(w.what)}</h2>`, list(info.privacy.sections[5].body.slice(1)),
].join('\n'))

mkdirSync(new URL('site/', root), { recursive: true })
writeFileSync(new URL('site/privacy.html', root), page(`${app} ${read('locales/ko.json').info.privacy.title}`, privacy))
writeFileSync(new URL('site/delete-account.html', root), page(words.ko.title, removal))
console.log(name ? 'written: site/' : 'written as drafts: site/')
