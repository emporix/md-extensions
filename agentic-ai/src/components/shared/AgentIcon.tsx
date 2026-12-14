import React, { useId } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faRobot } from '@fortawesome/free-solid-svg-icons'
import { iconMap } from '../../utils/agentHelpers'
import { svgIconMap, withUniqueIds } from '../../utils/agentIcons'

interface AgentIconProps {
  icon?: string | null
  className?: string
}

/** An agent's icon: a custom SVG from svgIconMap, a Font Awesome icon from iconMap, or the robot when unknown. */
export const AgentIcon: React.FC<AgentIconProps> = ({ icon, className }) => {
  const suffix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const svg = icon ? svgIconMap[icon] : undefined
  if (svg) {
    // Only bundled SVG assets reach this markup, never user input.
    return (
      <span
        className={className}
        style={{
          display: 'inline-block',
          width: '1em',
          height: '1em',
          verticalAlign: '-0.125em',
        }}
        dangerouslySetInnerHTML={{ __html: withUniqueIds(svg, suffix) }}
      />
    )
  }
  return (
    <FontAwesomeIcon
      icon={(icon && iconMap[icon]) || faRobot}
      className={className}
    />
  )
}
