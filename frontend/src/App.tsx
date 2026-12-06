import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout.tsx'
import { DatasetDetail } from './pages/DatasetDetail.tsx'
import { Home } from './pages/Home.tsx'
import { ModelDetail } from './pages/ModelDetail.tsx'
import { Models } from './pages/Models.tsx'
import { NotFound } from './pages/NotFound.tsx'
import { Publish } from './pages/Publish.tsx'
import { Verify } from './pages/Verify.tsx'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="publish" element={<Publish />} />
        <Route path="verify" element={<Verify />} />
        <Route path="models" element={<Models />} />
        <Route path="models/:id" element={<ModelDetail />} />
        <Route path="datasets/:id" element={<DatasetDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
