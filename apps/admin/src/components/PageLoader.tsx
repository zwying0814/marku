import { Spin } from '@douyinfe/semi-ui'

export function PageLoader() {
  return (
    <div className="marku-page-loader">
      <Spin size="large" tip="加载页面…" />
    </div>
  )
}
