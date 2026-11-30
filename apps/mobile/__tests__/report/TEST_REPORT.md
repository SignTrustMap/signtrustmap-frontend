# Automated Test & Coverage Report

> **Generated:** 2026-11-30 08:13:14 UTC  
> **Overall Status:** ✅ PASSED  
> **Execution Duration:** 10.93s  
> **Target Package:** `apps/mobile`

---

## 1. Test Execution Summary

| Category        | Total | Passed | Failed | Skipped | Pass Rate |
| :-------------- | :---: | :----: | :----: | :-----: | :-------: |
| **Test Suites** |  19   |   19   |   0    |    0    |  100.0%   |
| **Tests**       |  164  |  164   |   0    |    0    |  100.0%   |

## 2. Code Coverage Overview

| Metric         | Covered / Total | Percentage | Target Benchmark |   Status    |
| :------------- | :-------------: | :--------: | :--------------: | :---------: |
| **Branches**   |  11039 / 13942  | **79.17%** |      80.00%      | 🟡 Moderate |
| **Functions**  |   2476 / 2820   | **87.80%** |      80.00%      |   🟢 Pass   |
| **Lines**      |  11073 / 12290  | **90.09%** |      80.00%      |   🟢 Pass   |
| **Statements** |  11708 / 13268  | **88.24%** |      80.00%      |   🟢 Pass   |

### File-by-File Coverage

| File                                                                                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Lines |
| :------------------------------------------------------------------------------------- | :-----: | :------: | :-----: | :-----: | :-------------- |
| `apps/mobile/src/api/reviews/bounty-board.ts`                                          |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/review/components/review-gps-checkin-bar.tsx`                 |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/work/components/active-quest-item-card.tsx`                   |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/work/components/bounty-quest-card.tsx`                        |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/work/components/quest-claim-confirm-modal.tsx`                |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/work/hooks/use-bounty-board.ts`                               |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/work/pages/bounty-board-screen.tsx`                           |  0.00%  |  0.00%   |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/hooks/use-back-button.ts`                                             |  0.00%  | 100.00%  |  0.00%  |  0.00%  | -               |
| `apps/mobile/src/feature/navigation/utils/signs.ts`                                    | 32.30%  |  17.60%  | 71.42%  | 33.89%  | -               |
| `apps/mobile/src/feature/work/components/active-quest-banner.tsx`                      | 38.46%  |  16.00%  | 40.00%  | 34.37%  | -               |
| `apps/mobile/src/feature/navigation/hooks/use-native-gps.ts`                           | 34.09%  |  27.77%  | 80.00%  | 35.89%  | -               |
| `apps/mobile/src/feature/navigation/pages/navigation-start-screen.tsx`                 | 38.59%  |  34.42%  | 30.76%  | 43.13%  | -               |
| `apps/mobile/src/api/spatial/spatial.ts`                                               | 46.66%  |  51.56%  | 75.00%  | 47.50%  | -               |
| `apps/mobile/src/feature/upload/utils/video-processor.ts`                              | 47.94%  |  50.00%  | 80.00%  | 47.94%  | -               |
| `apps/mobile/src/feature/navigation/components/navigation-bottom-sheet.tsx`            | 51.85%  |  62.56%  | 45.00%  | 50.00%  | -               |
| `apps/mobile/src/services/location-permission.ts`                                      | 50.00%  |  53.24%  | 52.17%  | 51.48%  | -               |
| `apps/mobile/src/feature/work/components/mission-card-item.tsx`                        | 54.00%  |  52.43%  | 100.00% | 54.00%  | -               |
| `apps/mobile/src/feature/revalidation/pages/revalidation-review-screen.tsx`            | 53.77%  |  52.39%  | 41.53%  | 54.54%  | -               |
| `apps/mobile/src/feature/notifications/hooks/use-notifications.ts`                     | 51.72%  |  58.82%  | 53.84%  | 55.55%  | -               |
| `apps/mobile/src/services/maplibre.ts`                                                 | 66.66%  |  83.33%  | 100.00% | 55.55%  | -               |
| `apps/mobile/src/feature/navigation/utils/navigation-formatters.ts`                    | 57.89%  |  43.75%  | 100.00% | 58.06%  | -               |
| `apps/mobile/src/feature/profile/components/avatar-crop-modal.tsx`                     | 56.75%  |  71.42%  | 45.45%  | 59.15%  | -               |
| `apps/mobile/src/feature/navigation/pages/navigation-map-screen.tsx`                   | 60.07%  |  49.24%  | 61.85%  | 61.47%  | -               |
| `apps/mobile/src/services/camera-permission.ts`                                        | 50.00%  |  50.00%  | 100.00% | 61.53%  | -               |
| `apps/mobile/src/feature/upload/utils/survey-record-details.utils.ts`                  | 65.57%  |  62.96%  | 60.00%  | 62.26%  | -               |
| `apps/mobile/src/feature/review/components/review-instruction-modal.tsx`               | 62.50%  | 100.00%  | 50.00%  | 62.50%  | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-map-view.web.tsx`        | 61.53%  |  55.76%  | 75.00%  | 62.58%  | -               |
| `apps/mobile/src/feature/auth/hooks/use-google-login.ts`                               | 62.90%  |  38.09%  | 83.33%  | 62.90%  | -               |
| `apps/mobile/src/feature/upload/utils/submission-response.ts`                          | 63.15%  |  60.86%  | 50.00%  | 63.15%  | -               |
| `apps/mobile/src/feature/revalidation/pages/inspect-revalidate-screen.tsx`             | 63.10%  |  55.00%  | 62.50%  | 64.54%  | -               |
| `apps/mobile/src/feature/notifications/pages/notifications-screen.tsx`                 | 58.62%  |  54.90%  | 73.33%  | 65.30%  | -               |
| `apps/mobile/src/feature/navigation/pages/route-search-screen.tsx`                     | 61.53%  |  54.00%  | 53.84%  | 66.66%  | -               |
| `apps/mobile/src/feature/work/components/work-daily-tip-card.tsx`                      | 65.00%  |  40.00%  | 75.00%  | 68.42%  | -               |
| `apps/mobile/src/api/reviews/catalog-storage.ts`                                       | 63.33%  |  43.58%  | 100.00% | 68.62%  | -               |
| `apps/mobile/src/feature/upload/components/survey-scan-modal.tsx`                      | 64.70%  |  58.33%  | 45.45%  | 68.75%  | -               |
| `apps/mobile/src/feature/upload/utils/gpx.ts`                                          | 68.96%  |  61.53%  | 50.00%  | 68.96%  | -               |
| `apps/mobile/src/context/session-provider.tsx`                                         | 66.23%  |  48.48%  | 70.58%  | 70.42%  | -               |
| `apps/mobile/src/feature/upload/pages/new-survey-record-screen.tsx`                    | 66.66%  |  71.56%  | 55.00%  | 70.90%  | -               |
| `apps/mobile/src/feature/work/pages/returned-submission-item-screen.tsx`               | 67.46%  |  60.75%  | 59.03%  | 70.92%  | -               |
| `apps/mobile/src/feature/upload/hooks/use-survey-media-picker.ts`                      | 69.42%  |  68.51%  | 43.75%  | 70.94%  | -               |
| `apps/mobile/src/feature/revalidation/hooks/use-revalidation.ts`                       | 72.83%  |  61.79%  | 76.31%  | 72.15%  | -               |
| `apps/mobile/src/feature/review/pages/submission-review-screen.tsx`                    | 71.70%  |  64.80%  | 69.13%  | 72.50%  | -               |
| `apps/mobile/src/config/env.ts`                                                        | 69.56%  |  56.75%  | 50.00%  | 72.72%  | -               |
| `apps/mobile/src/feature/upload/utils/survey-image.ts`                                 | 69.66%  |  61.68%  | 100.00% | 72.83%  | -               |
| `apps/mobile/src/feature/review/components/report-new-sign-type-modal.tsx`             | 73.07%  |  73.07%  | 50.00%  | 73.07%  | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-sign-details-card.tsx`   | 73.86%  |  78.01%  | 65.00%  | 75.00%  | -               |
| `apps/mobile/src/feature/navigation/utils/gps.ts`                                      | 76.11%  |  76.92%  | 63.63%  | 75.80%  | -               |
| `apps/mobile/src/feature/auth/pages/login.tsx`                                         | 74.69%  |  72.15%  | 73.91%  | 76.71%  | -               |
| `apps/mobile/src/feature/navigation/hooks/use-navigation-sheet-gesture.ts`             | 79.12%  |  68.75%  | 86.36%  | 78.16%  | -               |
| `apps/mobile/src/hooks/use-storage.ts`                                                 | 78.94%  |  75.00%  | 100.00% | 78.94%  | -               |
| `apps/mobile/src/api/revalidation/revalidation.ts`                                     | 77.10%  |  70.21%  | 75.00%  | 79.18%  | -               |
| `apps/mobile/src/feature/work/pages/missions-screen.tsx`                               | 80.20%  |  59.23%  | 92.59%  | 79.54%  | -               |
| `apps/mobile/src/feature/profile/components/sign-filter-manager.tsx`                   | 76.47%  |  76.74%  | 71.42%  | 79.59%  | -               |
| `apps/mobile/src/hooks/use-app-update.ts`                                              | 80.00%  |  50.00%  | 100.00% | 80.00%  | -               |
| `apps/mobile/src/feature/profile/pages/sign-filters-screen.tsx`                        | 79.01%  |  79.77%  | 72.41%  | 81.01%  | -               |
| `apps/mobile/src/feature/upload/components/survey-video-player.tsx`                    | 76.25%  |  66.66%  | 94.11%  | 81.08%  | -               |
| `apps/mobile/src/feature/upload/pages/survey-record-details-screen.tsx`                | 80.61%  |  73.55%  | 81.52%  | 81.52%  | -               |
| `apps/mobile/src/components/badge.tsx`                                                 | 81.81%  |  80.55%  | 100.00% | 81.81%  | -               |
| `apps/mobile/src/feature/revalidation/context/revalidation-workflow-provider.tsx`      | 79.89%  |  58.82%  | 81.08%  | 81.81%  | -               |
| `apps/mobile/src/feature/work/pages/recaptures-screen.tsx`                             | 82.50%  |  76.36%  | 64.28%  | 82.05%  | -               |
| `apps/mobile/src/feature/review/context/review-workflow-provider.tsx`                  | 79.58%  |  55.30%  | 87.80%  | 82.82%  | -               |
| `apps/mobile/src/feature/upload/utils/image-file-gps.ts`                               | 76.88%  |  61.29%  | 90.90%  | 82.96%  | -               |
| `apps/mobile/src/api/saved-routes/saved-routes.ts`                                     | 76.19%  |  61.90%  | 100.00% | 83.33%  | -               |
| `apps/mobile/src/components/offline-map-modal.tsx`                                     | 83.33%  |  82.85%  | 90.90%  | 83.33%  | -               |
| `apps/mobile/src/feature/work/utils/quest-display.ts`                                  | 77.14%  |  75.00%  | 100.00% | 83.33%  | -               |
| `apps/mobile/src/feature/upload/utils/survey-image.ts`                                 | 82.02%  |  70.09%  | 100.00% | 85.18%  | -               |
| `apps/mobile/src/feature/revalidation/pages/inspect-revalidate-screen.tsx`             | 84.09%  |  75.78%  | 80.00%  | 85.23%  | -               |
| `apps/mobile/src/feature/upload/utils/video-file-gps.ts`                               | 86.48%  |  77.70%  | 83.33%  | 86.17%  | -               |
| `apps/mobile/src/feature/profile/hooks/use-sign-filter-modals.ts`                      | 83.21%  |  63.63%  | 87.50%  | 86.23%  | -               |
| `apps/mobile/src/hooks/use-offline-maps.ts`                                            | 86.88%  |  42.85%  | 94.44%  | 86.44%  | -               |
| `apps/mobile/src/feature/work/hooks/use-bounty-board.ts`                               | 81.39%  |  55.88%  | 93.75%  | 86.48%  | -               |
| `apps/mobile/src/feature/work/components/surveyor-work.tsx`                            | 82.00%  |  70.00%  | 60.00%  | 86.66%  | -               |
| `apps/mobile/src/feature/upload/pages/survey-submission-details-screen.tsx`            | 84.65%  |  80.34%  | 84.44%  | 86.87%  | -               |
| `apps/mobile/src/feature/navigation/components/navigation-upcoming-signs.tsx`          | 75.00%  |  72.09%  | 71.42%  | 86.95%  | -               |
| `apps/mobile/src/feature/navigation/hooks/use-native-gps.ts`                           | 88.23%  |  74.07%  | 100.00% | 86.95%  | -               |
| `apps/mobile/src/feature/credits/pages/custom-amount-screen.tsx`                       | 82.35%  |  50.00%  | 71.42%  | 87.50%  | -               |
| `apps/mobile/src/feature/work/pages/returned-submission-item-screen.tsx`               | 85.55%  |  76.02%  | 83.13%  | 87.60%  | -               |
| `apps/mobile/src/feature/review/pages/submission-review-screen.tsx`                    | 85.95%  |  77.93%  | 81.81%  | 87.77%  | -               |
| `apps/mobile/src/feature/work/pages/work-screen.tsx`                                   | 85.71%  |  73.33%  | 80.00%  | 87.87%  | -               |
| `apps/mobile/src/feature/work/components/reviewer-work.tsx`                            | 80.70%  |  75.55%  | 70.58%  | 88.23%  | -               |
| `apps/mobile/src/feature/work/pages/submission-complete-screen.tsx`                    | 88.46%  |  76.81%  | 75.00%  | 88.46%  | -               |
| `apps/mobile/src/components/update-modal.tsx`                                          | 80.00%  |  72.41%  | 66.66%  | 88.88%  | -               |
| `apps/mobile/src/feature/revalidation/pages/revalidation-review-screen.tsx`            | 86.78%  |  79.71%  | 74.60%  | 89.35%  | -               |
| `apps/mobile/src/feature/revalidation/hooks/use-revalidation.ts`                       | 90.00%  |  80.23%  | 83.33%  | 89.74%  | -               |
| `apps/mobile/src/feature/notifications/pages/notifications-screen.tsx`                 | 86.20%  |  88.23%  | 80.00%  | 89.79%  | -               |
| `apps/mobile/src/feature/review/context/review-workflow-provider.tsx`                  | 86.54%  |  68.66%  | 84.14%  | 89.97%  | -               |
| `apps/mobile/src/feature/profile/hooks/use-address-autocomplete.ts`                    | 90.78%  |  62.85%  | 87.50%  | 90.14%  | -               |
| `apps/mobile/src/feature/upload/utils/high-res-cropper.ts`                             | 90.27%  |  75.67%  | 90.90%  | 90.27%  | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-review-sheets.tsx`       | 90.47%  |  91.66%  | 75.00%  | 90.47%  | -               |
| `apps/mobile/src/services/update-service.ts`                                           | 90.00%  |  74.07%  | 100.00% | 90.62%  | -               |
| `apps/mobile/src/components/credit-balance-card.tsx`                                   | 90.90%  |  62.50%  | 100.00% | 90.90%  | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-sign-marker.tsx`         | 90.90%  |  90.69%  | 66.66%  | 90.90%  | -               |
| `apps/mobile/src/feature/upload/schemas/survey-record.schema.ts`                       | 89.13%  |  75.00%  | 100.00% | 90.90%  | -               |
| `apps/mobile/src/components/date-filter-sort-list.tsx`                                 | 91.30%  |  90.21%  | 88.88%  | 91.30%  | -               |
| `apps/mobile/src/feature/navigation/components/bookmark-route-modal.tsx`               | 91.42%  |  77.55%  | 100.00% | 91.30%  | -               |
| `apps/mobile/src/feature/review/pages/reviewer-stats-screen.tsx`                       | 87.01%  |  71.05%  | 76.47%  | 91.42%  | -               |
| `apps/mobile/src/components/error-boundary.tsx`                                        | 88.70%  |  76.78%  | 88.23%  | 91.52%  | -               |
| `apps/mobile/src/feature/auth/pages/forgot-password.tsx`                               | 82.82%  |  77.66%  | 87.87%  | 91.60%  | -               |
| `apps/mobile/src/feature/upload/components/android-gallery-modal.tsx`                  | 88.83%  |  73.39%  | 92.59%  | 91.70%  | -               |
| `apps/mobile/src/context/session-provider.tsx`                                         | 85.88%  |  59.18%  | 88.88%  | 92.30%  | -               |
| `apps/mobile/src/feature/review/pages/sign-catalog-screen.tsx`                         | 92.72%  |  86.48%  | 83.33%  | 92.30%  | -               |
| `apps/mobile/src/feature/navigation/pages/navigation-map-screen.tsx`                   | 90.63%  |  81.86%  | 93.00%  | 92.33%  | -               |
| `apps/mobile/src/feature/credits/pages/credit-history-screen.tsx`                      | 93.33%  |  75.00%  | 100.00% | 92.85%  | -               |
| `apps/mobile/src/services/location-permission.ts`                                      | 91.96%  |  90.90%  | 91.30%  | 93.06%  | -               |
| `apps/mobile/src/feature/navigation/components/navigation-map-view.tsx`                | 90.93%  |  77.33%  | 88.46%  | 93.14%  | -               |
| `apps/mobile/src/api/navigation/navigation.ts`                                         | 93.47%  |  63.23%  | 100.00% | 93.33%  | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-sign-marker.tsx`         | 93.33%  |  89.28%  | 100.00% | 93.33%  | -               |
| `apps/mobile/src/components/virtual-list.tsx`                                          | 93.75%  |  73.33%  | 100.00% | 93.75%  | -               |
| `apps/mobile/src/feature/navigation/components/bookmark-route-modal.tsx`               | 93.93%  |  77.08%  | 100.00% | 93.84%  | -               |
| `apps/mobile/src/feature/work/pages/recapture-camera-screen.tsx`                       | 93.23%  |  83.80%  | 100.00% | 93.84%  | -               |
| `apps/mobile/src/api/survey-submission/survey-submission.ts`                           | 90.19%  |  82.05%  | 100.00% | 93.87%  | -               |
| `apps/mobile/src/feature/upload/utils/selected-asset-gps.ts`                           | 92.91%  |  85.93%  | 100.00% | 94.16%  | -               |
| `apps/mobile/src/feature/credits/pages/top-up-screen.tsx`                              | 93.54%  |  82.75%  | 86.95%  | 94.25%  | -               |
| `apps/mobile/src/feature/work/components/active-quest-banner.tsx`                      | 95.23%  |  82.85%  | 90.00%  | 94.28%  | -               |
| `apps/mobile/src/feature/work/pages/returned-submissions-list-screen.tsx`              | 94.59%  |  94.73%  | 86.66%  | 94.28%  | -               |
| `apps/mobile/src/api/navigation/places.ts`                                             | 87.50%  |  67.24%  | 100.00% | 94.33%  | -               |
| `apps/mobile/src/hooks/use-date-filter-sort.ts`                                        | 93.91%  |  95.77%  | 100.00% | 94.33%  | -               |
| `apps/mobile/src/feature/credits/pages/top-up-screen.tsx`                              | 93.68%  |  84.12%  | 86.95%  | 94.38%  | -               |
| `apps/mobile/src/feature/work/components/work-missions-section.tsx`                    | 90.47%  |  63.63%  | 87.50%  | 94.44%  | -               |
| `apps/mobile/src/services/offline-map-service.ts`                                      | 91.28%  |  71.65%  | 100.00% | 94.52%  | -               |
| `apps/mobile/src/feature/work/components/work-daily-tip-card.tsx`                      | 90.00%  |  66.66%  | 100.00% | 94.73%  | -               |
| `apps/mobile/src/feature/upload/components/location-picker-modal.tsx`                  | 93.33%  |  77.41%  | 86.95%  | 95.12%  | -               |
| `apps/mobile/src/feature/profile/pages/edit-profile-screen.tsx`                        | 94.44%  |  80.32%  | 92.00%  | 95.45%  | -               |
| `apps/mobile/src/feature/auth/pages/register.tsx`                                      | 92.00%  |  84.00%  | 78.57%  | 95.55%  | -               |
| `apps/mobile/src/constants/message.ts`                                                 | 95.72%  | 100.00%  | 44.44%  | 95.72%  | -               |
| `apps/mobile/src/feature/review/pages/reviewer-history-screen.tsx`                     | 92.59%  |  50.00%  | 91.66%  | 95.83%  | -               |
| `apps/mobile/src/feature/upload/pages/survey-history-screen.tsx`                       | 96.00%  |  87.62%  | 90.90%  | 95.83%  | -               |
| `apps/mobile/src/feature/navigation/hooks/use-auto-reroute.ts`                         | 94.23%  |  89.47%  | 100.00% | 95.91%  | -               |
| `apps/mobile/src/feature/work/components/reviewer-work.tsx`                            | 89.65%  |  65.21%  | 72.72%  | 96.15%  | -               |
| `apps/mobile/src/feature/navigation/utils/route-progress.ts`                           | 96.42%  |  66.66%  | 100.00% | 96.29%  | -               |
| `apps/mobile/src/feature/review/components/review-history-item-card.tsx`               | 89.65%  |  79.16%  | 100.00% | 96.29%  | -               |
| `apps/mobile/src/feature/saved-routes/hooks/use-saved-routes.ts`                       | 88.23%  |  62.50%  | 94.11%  | 96.77%  | -               |
| `apps/mobile/src/feature/upload/hooks/use-save-survey-draft.ts`                        | 94.52%  |  71.42%  | 100.00% | 97.01%  | -               |
| `apps/mobile/src/context/sign-filter-provider.tsx`                                     | 96.73%  |  85.13%  | 97.43%  | 97.10%  | -               |
| `apps/mobile/src/feature/upload/pages/survey-route-map-screen.tsx`                     | 93.50%  |  88.11%  | 94.11%  | 97.10%  | -               |
| `apps/mobile/src/feature/navigation/pages/route-search-screen.tsx`                     | 97.43%  |  90.00%  | 92.30%  | 97.22%  | -               |
| `apps/mobile/src/api/spatial/spatial.ts`                                               | 90.69%  |  84.37%  | 100.00% | 97.36%  | -               |
| `apps/mobile/src/components/navigation-sign-verify-card.tsx`                           | 93.47%  |  83.78%  | 84.61%  | 97.43%  | -               |
| `apps/mobile/src/feature/work/hooks/use-daily-tasks.ts`                                | 95.00%  |  74.54%  | 100.00% | 97.43%  | -               |
| `apps/mobile/src/feature/review/hooks/use-reviewer-sign-navigation.ts`                 | 97.50%  |  81.81%  | 100.00% | 97.50%  | -               |
| `apps/mobile/src/feature/upload/utils/crop-sync-manager.ts`                            | 98.48%  |  93.33%  | 100.00% | 98.48%  | -               |
| `apps/mobile/src/api/revalidation/revalidation.media.ts`                               | 98.73%  |  92.55%  | 100.00% | 98.59%  | -               |
| `apps/mobile/src/feature/work/pages/bounty-board-screen.tsx`                           | 98.05%  |  89.90%  | 100.00% | 98.98%  | -               |
| `apps/mobile/src/feature/upload/hooks/use-survey-submission.ts`                        | 96.00%  |  75.70%  | 100.00% | 99.13%  | -               |
| `apps/mobile/src/api/api-client.ts`                                                    | 100.00% |  82.75%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/api.ts`                                                           | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/query-client.ts`                                                  | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/auth/auth.ts`                                                     | 100.00% |  85.71%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/daily-tasks/daily-tasks.ts`                                       | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/navigation/hazards.ts`                                            | 100.00% |  95.65%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/navigation/saved-routes.ts`                                       | 100.00% |  47.61%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/navigation/signs.ts`                                              | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/notifications/notifications.ts`                                   | 100.00% |  25.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/reviews/catalog.ts`                                               | 100.00% |  85.71%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/reviews/review-workflow.ts`                                       | 100.00% |  94.26%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/reviews/review.ts`                                                | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/sign-map/sign-map.ts`                                             | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/spatial/offline-tiles.ts`                                         | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/api/wallet/wallet.ts`                                                 | 100.00% |  77.77%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/app-bottom-tabs.tsx`                                       | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/button.tsx`                                                | 100.00% |  90.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/divider.tsx`                                               | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/image-inspection-modal.tsx`                                | 100.00% |  80.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/input.tsx`                                                 | 98.07%  |  86.86%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/navigation-maneuver-banner.tsx`                            | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/navigation-sign-alert-banner.tsx`                          | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/screen-container.tsx`                                      | 100.00% |  91.66%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/skeleton.tsx`                                              | 100.00% |  89.28%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/themed-text.tsx`                                           | 100.00% |  95.23%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/themed-view.tsx`                                           | 100.00% |  50.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/components/toast.tsx`                                                 | 100.00% |  61.53%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/constants/const.ts`                                                   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/constants/revalidation.ts`                                            | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/constants/theme.ts`                                                   | 100.00% |  50.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/context/navigation-active-provider.tsx`                               | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/auth/hooks/use-login.ts`                                      | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/auth/hooks/use-register.ts`                                   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/credits/components/credit-flow-state.tsx`                     | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/credits/components/credit-screen-header.tsx`                  | 100.00% |  50.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/credits/components/transaction-list.tsx`                      | 100.00% |  76.92%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/credits/hooks/use-wallet.ts`                                  | 100.00% |  90.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/credits/pages/credits-overview-screen.tsx`                    | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/components/home-sign-filter-card.tsx`              | 100.00% |  72.91%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/components/map-location-pin.tsx`                   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/components/navigation-complete-modal.tsx`          | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/hooks/use-navigation.ts`                           | 88.67%  |  65.62%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/hooks/use-places.ts`                               | 95.23%  |  87.50%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/hooks/use-saved-routes.ts`                         | 100.00% |  83.33%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/hooks/use-sign-proximity-alert.ts`                 | 100.00% |  89.79%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/hooks/use-signs.ts`                                | 94.44%  |  92.30%  | 90.90%  | 100.00% | -               |
| `apps/mobile/src/feature/navigation/styles/navigation-map-screen.styles.ts`            | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/utils/location.ts`                                 | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/utils/navigation-formatters.ts`                    | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/navigation/utils/signs.ts`                                    | 100.00% |  96.32%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/components/sign-filter-modals.tsx`                    | 100.00% |  83.52%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/schemas/edit-profile.schema.ts`                       | 100.00% |  80.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/styles/edit-profile-screen.styles.ts`                 | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/styles/sign-filter-manager.styles.ts`                 | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/styles/sign-filter-modals.styles.ts`                  | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/profile/styles/sign-filters-screen.styles.ts`                 | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-decision-badge.tsx`      | 100.00% |  90.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/components/revalidation-voted-result-card.tsx`   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/styles/inspect-revalidate-screen.styles.ts`      | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/styles/revalidation-map-screen.styles.ts`        | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/styles/revalidation-review-screen.styles.ts`     | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/revalidation/styles/revalidation-sign-details-card.styles.ts` | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/components/review-bottom-tabs.tsx`                     | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/components/reviewer-work-panel.tsx`                    | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/components/submission-review-sheets.tsx`               | 100.00% |  80.61%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/components/submission-voted-result-card.tsx`           | 100.00% |  82.85%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/hooks/use-recapture.ts`                                | 100.00% |  66.66%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/hooks/use-review.ts`                                   | 100.00% |  76.66%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/pages/submission-finished-screen.tsx`                  | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/review/pages/submission-summary-screen.tsx`                   | 100.00% |  75.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/saved-routes/utils/polyline.ts`                               | 100.00% |  58.33%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/splash/pages/splash-screen.tsx`                               | 100.00% |  95.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/upload/components/surveyor-work-panel.tsx`                    | 100.00% |  83.33%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/upload/hooks/use-reverse-geocode.ts`                          | 100.00% |  84.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/upload/pages/survey-finish-screen.tsx`                        | 100.00% |  50.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/upload/types/survey-media.ts`                                 | 100.00% |  87.50%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/upload/utils/chunk-upload-manager.ts`                         | 100.00% |  75.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/work/components/driver-work.tsx`                              | 90.47%  |  56.25%  | 71.42%  | 100.00% | -               |
| `apps/mobile/src/feature/work/components/work-action-badge.tsx`                        | 100.00% |  93.33%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/work/components/work-action-card.tsx`                         | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/work/pages/recorded-signs-screen.tsx`                         | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/work/styles/returned-submission-item-screen.styles.ts`        | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/feature/work/utils/returned-submission-status.ts`                     | 100.00% |  95.45%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/hooks/use-authentication.ts`                                          | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/hooks/use-debounce.ts`                                                | 100.00% |  0.00%   | 100.00% | 100.00% | -               |
| `apps/mobile/src/hooks/use-theme.ts`                                                   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/hooks/use-work-route.ts`                                              | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/services/api-client.ts`                                               | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/utils/cardinal-direction.ts`                                          | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/utils/format-date.ts`                                                 | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/utils/freshness.ts`                                                   | 100.00% | 100.00%  | 100.00% | 100.00% | -               |
| `apps/mobile/src/utils/responsive.ts`                                                  | 100.00% | 100.00%  | 100.00% | 100.00% | -               |

## 4. Test Suites Breakdown

| Test Suite                                                                          |  Tests  | Duration | Status  |
| :---------------------------------------------------------------------------------- | :-----: | :------: | :-----: |
| `apps/mobile/__tests__/unit/work/daily-tasks-api.test.ts`                           |  4 / 4  |  2.70s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/work-daily-tip-card.test.tsx`                      |  3 / 3  |  4.66s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/work-action-badge.test.tsx`                        |  7 / 7  |  5.00s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/submission-complete-screen.test.tsx`               |  5 / 5  |  5.59s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/bounty-quest-navigation.test.tsx`                  |  5 / 5  |  5.16s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/work-routes.test.tsx`                              | 30 / 30 |  5.30s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/daily-tasks-and-mission-card.test.tsx`             |  6 / 6  |  5.29s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/mission-card-item-and-daily-tasks-branch.test.tsx` |  2 / 2  |  6.18s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/missions-screen.test.tsx`                          |  9 / 9  |  6.21s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/bounty-board-screen-branch.test.tsx`               |  3 / 3  |  6.52s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/recapture-camera-screen-branch.test.tsx`           |  3 / 3  |  6.46s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/work-roles.test.tsx`                               | 28 / 28 |  6.79s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/recapture-camera-screen.test.tsx`                  |  7 / 7  |  6.53s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/bounty-board-branch.test.tsx`                      |  7 / 7  |  6.75s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/small-utils-and-cards-branch.test.tsx`             |  8 / 8  |  7.21s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/returned-submission-item-branch.test.tsx`          |  2 / 2  |  7.42s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/work-features.test.tsx`                            |  8 / 8  |  7.17s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/returned-submissions-list-screen.test.tsx`         |  7 / 7  |  7.72s   | ✅ Pass |
| `apps/mobile/__tests__/unit/work/returned-submission-item-screen.test.tsx`          | 20 / 20 |  8.31s   | ✅ Pass |
