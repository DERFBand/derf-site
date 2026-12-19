export function buildForumPostTree(posts) {
  const nodes = new Map()
  posts.forEach((post) => {
    nodes.set(post.id, { post, children: [] })
  })
  const roots = []
  posts.forEach((post) => {
    const node = nodes.get(post.id)
    if (post.parent_id && nodes.has(post.parent_id)) {
      nodes.get(post.parent_id).children.push(node)
    } else {
      roots.push(node)
    }
  })
  return roots
}

export function flattenForumPostTree(roots) {
  const flat = []
  const visit = (node, depth, opener) => {
    const isOpener = opener && depth === 0
    flat.push({ post: node.post, depth, isOpener })
    node.children.forEach((child) => visit(child, depth + 1, false))
  }
  roots.forEach((root, index) => visit(root, 0, index === 0))
  return flat
}