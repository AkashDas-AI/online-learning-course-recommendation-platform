import { MOCK_COURSES, MOCK_RECOMMENDATIONS } from '../constants/mockData';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { RecommendationCard } from '../components/dashboard/RecommendationCard';

export function RecommendationsPage() {
  const recommendedItems = MOCK_RECOMMENDATIONS.map((rec) => ({
    rec,
    course: MOCK_COURSES.find((c) => c.id === rec.courseId),
  })).filter((item) => Boolean(item.course));

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="info">Phase 8 Algorithm UI Preview (Mock Scores)</Badge>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Personalized Course Recommendations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Preview of ranked course matches using the platform&apos;s weighted scoring model.
        </p>
      </div>

      <Card className="border-brand-800 bg-brand-900 text-white">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">
              Scoring Formula (Phase 8 Backend Service)
            </p>
            <p className="mt-1 font-mono text-sm text-white sm:text-base">
              R = 0.40I + 0.25S + 0.20C + 0.15T
            </p>
          </div>
          <p className="max-w-md text-xs text-slate-300">
            Scores shown below are static frontend mock values demonstrating
            factor breakdowns (Interest, Skill, Category, Tags) normalized to 0–100.
          </p>
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {recommendedItems.map(({ course, rec }) => (
          <RecommendationCard
            key={course.id}
            course={course}
            recommendation={rec}
          />
        ))}
      </div>
    </div>
  );
}
