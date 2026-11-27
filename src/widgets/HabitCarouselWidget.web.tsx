import type { HabitCarouselWidgetProps } from './types';

type WebWidgetStub = {
  updateSnapshot: (_props: HabitCarouselWidgetProps) => void;
  updateTimeline: (_entries: { date: Date; props: HabitCarouselWidgetProps }[]) => void;
  reload: () => void;
};

const HabitCarouselWidget: WebWidgetStub = {
  updateSnapshot: () => {},
  updateTimeline: () => {},
  reload: () => {},
};

export default HabitCarouselWidget;
