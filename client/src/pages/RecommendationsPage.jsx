import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { recommendationService } from '../services/recommendationService';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Loader } from '../components/common/Loader';
import { RecommendationCard } from '../components/courses/RecommendationCard';

const LIMIT_OPTIONS = [5, 10, 20, 50];

export function RecommendationsPage() {
  const [limit, setLimit] = useState(10);
  const [recommendations, setRecommendations] = useState([]);
  const [meta, setMeta] = useState({ limit: 10, count: 0, totalEligible: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const requestSeqRef = useRef(0);

  const fetchRecommendations = useCallback(
    async (signal) => {
      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setError(null);
      setRecommendations([]);

      try {
        const result = await recommendationService.getRecommendations(
          { limit },
          signal
        );
        if (seq === requestSeqRef.current) {
          setRecommendations(result.recommendations);
          setMeta(result.meta);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          setRecommendations([]);
          if (err?.status === 401) {
            setError(
              'Your session has expired. Please sign in again to view recommendations.'
            );
          } else if (err?.status === 403) {
            setError(
              'Recommendations are available for student accounts only.'
            );
          } else if (err?.status === 404) {
            setError('Recommendations service is currently unavailable.');
          } else {
            setError(
              err?.message ||
                'Unable to load recommendations right now. Please try again.'
            );
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [limit, refreshToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchRecommendations(controller.signal);
    return () => controller.abort();
  }, [fetchRecommendations]);

  const hasColdStart =
    recommendations.length > 0 &&
    recommendations.every((item) => item.isColdStart);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Recommended Courses
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Courses ranked using your interests, skill level, preferred categories, and course tags.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="recommendation-limit"
            className="text-xs font-medium text-slate-600"
          >
            Show:
          </label>
          <select
            id="recommendation-limit"
            value={limit}
            disabled={isLoading}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="rounded-xl border border-stone-300 bg-surface px-3 py-2 text-xs font-medium text-ink shadow-card focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {LIMIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                Top {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasColdStart && (
        <Card className="border-tealMuted-200 bg-tealMuted-50/70">
          <p className="text-sm font-semibold text-tealMuted-900">
            General Catalog Recommendations
          </p>
          <p className="mt-1 text-xs text-tealMuted-800">
            Your profile does not yet have personal interests or preferred categories, so these results are ordered by general catalog quality rather than personal match.
          </p>
        </Card>
      )}

      {isLoading ? (
        <Loader label="Finding recommendations for you..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => setRefreshToken((prev) => prev + 1)}
        />
      ) : recommendations.length === 0 ? (
        <EmptyState
          title="No recommendations available right now"
          description="There are currently no eligible courses to recommend. Browse the published catalog to explore all available courses."
          action={
            <Link to={ROUTES.COURSES}>
              <Button size="sm">Browse Courses</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Showing {recommendations.length} of {meta.totalEligible} eligible courses
          </p>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {recommendations.map((rec) => (
              <RecommendationCard key={rec.course.id} recommendation={rec} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
