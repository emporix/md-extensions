import { iconMap } from './agentHelpers'
import humanRobotIdeaSvg from '../assets/agent-icons/human-robot-idea.svg?raw'
import robotChecklistSvg from '../assets/agent-icons/robot-checklist.svg?raw'

/** Makes the root <svg> fill its 1em box, as a Font Awesome glyph does: its own width and height are dropped. */
export const fitRoot = (svg: string): string =>
  svg.replace(/<svg\b[^>]*>/, (root) =>
    root
      .replace(/\s(?:width|height)="[^"]*"/g, '')
      .replace(
        '<svg',
        '<svg style="width:100%;height:100%;display:block" aria-hidden="true"'
      )
  )

/**
 * Custom single-colour icons (fill currentColor), stored on the agent under these keys next to the Font Awesome
 * ones in iconMap. They are bundled assets, rendered inline so that they take the text colour.
 */
export const svgIconMap: Readonly<Record<string, string>> = {
  'human-robot-idea': fitRoot(humanRobotIdeaSvg),
  'robot-checklist': fitRoot(robotChecklistSvg),
}

/** Every icon key an agent can use: the Font Awesome ones first, then the custom ones. */
export const agentIconKeys = (): string[] => [
  ...Object.keys(iconMap),
  ...Object.keys(svgIconMap),
]

/** Mask ids must be unique per rendered copy, or every copy points at the first one in the page. */
export const withUniqueIds = (svg: string, suffix: string): string =>
  svg
    .replace(/\bid="([^"]+)"/g, `id="$1-${suffix}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${suffix})`)
