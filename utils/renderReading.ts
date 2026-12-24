import { marked, type Token, type Tokens } from 'marked'
import { h, type VNodeChild } from 'vue'

// 仅用固定的 Vue 节点展示内容，原始 HTML 和未识别的语法由 Vue 作为文本转义。
function nodes(tokens: Token[] = []): VNodeChild[] {
  return tokens.map((token): VNodeChild => {
    switch (token.type) {
      case 'space': case 'def': return null
      case 'br': case 'hr': return h(token.type)
      case 'paragraph': return h('p', nodes(token.tokens))
      case 'heading': return h('h' + token.depth, nodes(token.tokens))
      case 'strong': case 'em': case 'del': case 'blockquote':
        return h(token.type, nodes(token.tokens))
      case 'code': return h('pre', [h('code', token.text)])
      case 'codespan': return h('code', token.text)
      case 'list': return h(token.ordered ? 'ol' : 'ul', { start: token.start || undefined }, nodes(token.items))
      case 'list_item': return h('li', nodes(token.tokens))
      case 'table': {
        const row = (cells: Tokens.TableCell[]) => h('tr', cells.map(cell =>
          h(cell.header ? 'th' : 'td', nodes(cell.tokens))))
        return h('table', [h('thead', [row(token.header)]), h('tbody', token.rows.map(row))])
      }
      case 'link': {
        const children = nodes(token.tokens)
        if (!/^https:\/\//i.test(token.href)) return children
        return h('a', { href: token.href, rel: 'noreferrer noopener' }, children)
      }
      case 'image': case 'escape': return token.text
      case 'text': return token.tokens ? nodes(token.tokens) : token.text
      default: return token.raw
    }
  })
}

export function renderReading(content: string): VNodeChild[] {
  try { return nodes(marked.lexer(content, { gfm: true, breaks: true })) }
  catch { return [content] }
}
