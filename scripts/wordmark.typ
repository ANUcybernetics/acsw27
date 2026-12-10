// Renders the ACSW ’27 wordmark from the planning repo's letterhead template,
// so the site and the documents carry the same lockup. From this directory's
// parent, with the planning repo's typst and the Public Sans font installed:
//
//   typst compile --root .. scripts/wordmark.typ src/assets/wordmark.svg
//   sed 's/#000000/#ffffff/g' src/assets/wordmark.svg > src/assets/wordmark-dark.svg
#import "/template/acsw27-wordmark.typ": acsw27-wordmark

#set page(width: auto, height: auto, margin: 0pt, fill: none)
#acsw27-wordmark(size: 100pt)
