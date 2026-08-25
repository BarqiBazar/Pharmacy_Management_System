import { Toast } from 'primereact/toast';
import { useRef } from 'react';
import { Link, Outlet } from 'react-router-dom';

function App() {
  const toast = useRef(null);

  return (
    <main className='h-screen p-2 font-smooth'>
      <Toast ref={toast}  position='top-center'/>
      <Outlet />
    </main>
  );
}

export default App;
