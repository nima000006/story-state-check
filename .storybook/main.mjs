export default {
  stories: [process.env.STORY_STATE_INCLUDE_ERROR === '1' ? '../stories/Orders.complete.stories.jsx' : '../stories/Orders.missing.stories.jsx'],
  framework: { name: '@storybook/react-vite', options: {} },
}
