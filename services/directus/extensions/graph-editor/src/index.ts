import { defineModule } from '@directus/extensions-sdk';
import GraphEditorApp from './GraphEditorApp.vue';

export default defineModule({
  id: 'graph-editor',
  name: 'Graph Editor',
  icon: 'hub',
  routes: [
    {
      path: '',
      component: GraphEditorApp,
    },
  ],
});
