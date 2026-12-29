import { debuglog } from 'node:util';
import Walker from 'node-source-walk';
import sass from 'gonzales-pe';

const debug = debuglog('detective-scss');

/**
 * Extract the @import, @use and @forward dependencies from a given scss file's content.
 *
 * @param {string} content
 * @param {object} [options]
 * @param {boolean} [options.url] - include url() references
 * @returns {string[]}
 */
export default function detective(content, options = {}) {
  if (content === undefined) throw new Error('content not given');
  if (typeof content !== 'string') throw new Error('content is not a string');

  let ast = {};

  try {
    debug('content: %s', content);
    ast = sass.parse(content, { syntax: 'scss' });
  } catch(error) {
    debug('parse error: %s', error.message);
  }

  detective.ast = ast;

  const walker = new Walker();
  const dependencies = [];

  walker.walk(ast, node => {
    if (isImportStatement(node)) {
      // Only quoted paths are dependencies in SCSS import preludes.
      dependencies.push(...extractDependencies(node, ['string']));
      return;
    }

    if (options.url && node.type === 'uri') {
      dependencies.push(...extractDependencies(node, ['string', 'ident', 'raw']));
    }
  });

  return dependencies;
}

/**
 * @param {object} node
 * @returns {boolean}
 */
function isImportStatement(node) {
  if (!node || node.type !== 'atrule') return false;
  if (node.content.length === 0 || node.content[0].type !== 'atkeyword') return false;

  const atKeyword = node.content[0];

  if (atKeyword.content.length === 0) return false;

  const keyword = atKeyword.content[0];
  return keyword.type === 'ident' && ['import', 'use', 'forward'].includes(keyword.content.toLowerCase());
}

/**
 * @param {object} importStatementNode
 * @param {string[]} innerNodeTypes
 * @returns {string[]}
 */
function extractDependencies(importStatementNode, innerNodeTypes) {
  return importStatementNode.content
    .filter(innerNode => innerNodeTypes.includes(innerNode.type))
    .map(identifierNode => identifierNode.content.replaceAll(/["']/g, ''));
}
