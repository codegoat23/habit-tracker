import type { DailyBriefingWidgetProps } from './types';

type WebWidgetStub = {
  updateSnapshot: (_props: DailyBriefingWidgetProps) => void;
  updateTimeline: (_entries: { date: Date; props: DailyBriefingWidgetProps }[]) => void;
  reload: () => void;
};

const DailyBriefingWidget: WebWidgetStub = {
  updateSnapshot: () => {},
  updateTimeline: () => {},
  reload: () => {},
};

export default DailyBriefingWidget;
